import { create } from 'zustand';
import { Language } from '../i18n/translations';
import {
  CameraMode,
  DISTRICTS,
  DistrictId,
  SPAWN_PRESETS,
  SpawnPreset,
  TimeOfDay,
  TransitMode,
  WeatherType,
} from '../data/worldData';
import {
  computeHKSolarTimes,
  formatDecimalHour,
  getHongKongNow,
  HKSolarTimes,
  SeasonType,
} from '../scene/hkAstronomy';

export interface CapturedPhoto {
  id: string;
  dataUrl: string;
  district: DistrictId;
  timeLabel: string;
  season: SeasonType;
  weather: WeatherType;
  timestamp: string;
}

export interface SaveSlot {
  slotId: number;
  savedAt: string;
  district: DistrictId;
  spawnLabel: string;
  timeOfDay: TimeOfDay;
  hourOfDay: number;
  season: SeasonType;
  weather: WeatherType;
  playerPosition: [number, number, number];
  playerYaw: number;
  photoCount: number;
}

export interface GameSettings {
  language: Language;
  filmGrain: boolean;
  letterbox: boolean;
  bloom: boolean;
  cameraSensitivity: number;
}

export interface TransitState {
  active: boolean;
  mode: TransitMode;
  from: DistrictId;
  to: DistrictId;
}

export interface MapWaypoint {
  x: number;
  z: number;
  label: string;
}

export type AppScreen = 'title' | 'playing';
export type ModalType = 'none' | 'new_journey' | 'saves' | 'settings' | 'map' | 'album';
export type MapTabType = 'district' | 'hongkong';

const STORAGE_SAVES_KEY = 'eason_hk_world_saves_v2';
const STORAGE_SETTINGS_KEY = 'eason_hk_world_settings_v1';

const INITIAL_HK_NOW = getHongKongNow();
const INITIAL_SOLAR = computeHKSolarTimes(
  INITIAL_HK_NOW.year,
  INITIAL_HK_NOW.month,
  INITIAL_HK_NOW.day
);

export function presetToHour(preset: TimeOfDay, solar: HKSolarTimes): number {
  switch (preset) {
    case 'dawn':
      return solar.sunriseHour;
    case 'afternoon':
      return 15.5;
    case 'sunset':
      return solar.sunsetHour;
    case 'night':
      return 20.5;
    case 'midnight':
      return 1.0;
  }
}

export function hourToTimeOfDay(hour: number, solar: HKSolarTimes): TimeOfDay {
  const h = ((hour % 24) + 24) % 24;
  if (h >= solar.sunriseHour - 1.2 && h < solar.sunriseHour + 1.5) return 'dawn';
  if (h >= solar.sunriseHour + 1.5 && h < solar.sunsetHour - 1.2) return 'afternoon';
  if (h >= solar.sunsetHour - 1.2 && h < solar.sunsetHour + 1.0) return 'sunset';
  if (h >= solar.sunsetHour + 1.0 && h < 23.5) return 'night';
  return 'midnight';
}

function loadInitialSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      return {
        language: 'zh-HK',
        filmGrain: true,
        letterbox: true,
        bloom: true,
        cameraSensitivity: 1.0,
        ...JSON.parse(raw),
      };
    }
  } catch {
    // ignore
  }
  return {
    language: 'zh-HK',
    filmGrain: true,
    letterbox: true,
    bloom: true,
    cameraSensitivity: 1.0,
  };
}

function loadInitialSaves(): (SaveSlot | null)[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 3) return parsed;
    }
  } catch {
    // ignore
  }
  return [null, null, null];
}

function persistSaves(saves: (SaveSlot | null)[]) {
  try {
    localStorage.setItem(STORAGE_SAVES_KEY, JSON.stringify(saves));
  } catch {
    // ignore
  }
}

function persistSettings(settings: GameSettings) {
  try {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

interface GameStore {
  screen: AppScreen;
  modal: ModalType;
  mapTab: MapTabType;
  settings: GameSettings;
  saves: (SaveSlot | null)[];
  activeSlotId: number;

  // World & Astronomical Time/Season state
  currentDistrict: DistrictId;
  timeOfDay: TimeOfDay;
  hourOfDay: number;
  liveTimeSync: boolean;
  season: SeasonType;
  hkDateString: string;
  solarInfo: HKSolarTimes;
  weather: WeatherType;

  // Player & Camera state
  cameraMode: CameraMode;
  playerPosition: [number, number, number];
  playerYaw: number;
  playerPosture: 'idle' | 'walk' | 'run' | 'jump' | 'sit';
  nearbySeatLabel: string | null;
  teleportNonce: number;
  nearbyLandmark: string | null;
  currentStreet: string | null;
  waypoint: MapWaypoint | null;

  // Transit & toast & album
  transit: TransitState | null;
  toastMessage: string | null;
  photos: CapturedPhoto[];
  captureRequested: number;

  // Actions
  setModal: (modal: ModalType) => void;
  openMap: (tab?: MapTabType) => void;
  setMapTab: (tab: MapTabType) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  startNewJourney: (preset?: SpawnPreset) => void;
  continueLatestSave: () => void;
  loadSaveSlot: (slotId: number) => void;
  saveToSlot: (slotId: number) => void;
  deleteSaveSlot: (slotId: number) => void;
  returnToTitle: () => void;

  setTimeOfDay: (time: TimeOfDay) => void;
  setHourOfDay: (hour: number) => void;
  useLiveHongKongTime: () => void;
  setSeason: (season: SeasonType) => void;
  setWeather: (weather: WeatherType) => void;

  cycleCameraMode: () => void;
  setCameraMode: (mode: CameraMode) => void;
  syncPlayerTransform: (
    pos: [number, number, number],
    yaw: number,
    landmark: string | null,
    street: string | null,
    posture?: 'idle' | 'walk' | 'run' | 'jump' | 'sit',
    seatLabel?: string | null
  ) => void;
  setWaypoint: (wp: MapWaypoint | null) => void;
  teleportInDistrict: (pos: [number, number, number], yaw: number, label?: string) => void;
  travelToDistrict: (to: DistrictId, mode: TransitMode) => void;
  finishTransit: () => void;

  requestPhotoCapture: () => void;
  addCapturedPhoto: (dataUrl: string) => void;
  showToast: (msg: string) => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  screen: 'title',
  modal: 'none',
  mapTab: 'district',
  settings: loadInitialSettings(),
  saves: loadInitialSaves(),
  activeSlotId: 0,

  currentDistrict: 'central',
  timeOfDay: hourToTimeOfDay(INITIAL_HK_NOW.decimalHour, INITIAL_SOLAR),
  hourOfDay: INITIAL_HK_NOW.decimalHour,
  liveTimeSync: true,
  season: INITIAL_HK_NOW.season,
  hkDateString: INITIAL_HK_NOW.dateString,
  solarInfo: INITIAL_SOLAR,
  weather: 'clear',

  cameraMode: 'third',
  playerPosition: [-149.6, 0, 24.2],
  playerYaw: 0,
  playerPosture: 'idle',
  nearbySeatLabel: null,
  teleportNonce: 0,
  nearbyLandmark: null,
  currentStreet: null,
  waypoint: null,

  transit: null,
  toastMessage: null,
  photos: [],
  captureRequested: 0,

  setModal: (modal) => set({ modal }),
  openMap: (tab = 'district') => set({ modal: 'map', mapTab: tab }),
  setMapTab: (mapTab) => set({ mapTab }),

  updateSettings: (partial) => {
    const next = { ...get().settings, ...partial };
    persistSettings(next);
    set({ settings: next });
  },

  startNewJourney: (chosenPreset) => {
    const preset =
      chosenPreset ?? SPAWN_PRESETS[Math.floor(Math.random() * SPAWN_PRESETS.length)];
    const st = get();
    const lang = st.settings.language;
    const saves = [...st.saves];
    const emptyIdx = saves.findIndex((s) => s === null);
    const slotId = emptyIdx >= 0 ? emptyIdx : 0;
    const hour = presetToHour(preset.timeOfDay, st.solarInfo);

    const newSave: SaveSlot = {
      slotId,
      savedAt: new Date().toLocaleString('zh-HK', { hour12: false }),
      district: preset.district,
      spawnLabel: preset.title[lang],
      timeOfDay: preset.timeOfDay,
      hourOfDay: hour,
      season: st.season,
      weather: preset.weather,
      playerPosition: preset.position,
      playerYaw: preset.yaw,
      photoCount: 0,
    };
    saves[slotId] = newSave;
    persistSaves(saves);

    set((prev) => ({
      screen: 'playing',
      modal: 'none',
      saves,
      activeSlotId: slotId,
      currentDistrict: preset.district,
      timeOfDay: preset.timeOfDay,
      hourOfDay: hour,
      liveTimeSync: false,
      weather: preset.weather,
      playerPosition: preset.position,
      playerYaw: preset.yaw,
      teleportNonce: prev.teleportNonce + 1,
      cameraMode: 'third',
      photos: [],
    }));
    get().showToast(`${preset.title[lang]} · ${DISTRICTS[preset.district].name[lang]}`);
  },

  continueLatestSave: () => {
    const saves = get().saves;
    const valid = saves.filter((s): s is SaveSlot => s !== null);
    if (valid.length === 0) {
      set({ modal: 'new_journey' });
      return;
    }
    get().loadSaveSlot(valid[0].slotId);
  },

  loadSaveSlot: (slotId) => {
    const slot = get().saves[slotId];
    if (!slot) return;
    set((prev) => ({
      screen: 'playing',
      modal: 'none',
      activeSlotId: slotId,
      currentDistrict: slot.district,
      timeOfDay: slot.timeOfDay,
      hourOfDay: slot.hourOfDay ?? presetToHour(slot.timeOfDay, prev.solarInfo),
      liveTimeSync: false,
      season: slot.season ?? prev.season,
      weather: slot.weather,
      playerPosition: slot.playerPosition,
      playerYaw: slot.playerYaw,
      teleportNonce: prev.teleportNonce + 1,
    }));
  },

  saveToSlot: (slotId) => {
    const st = get();
    const lang = st.settings.language;
    const saves = [...st.saves];
    saves[slotId] = {
      slotId,
      savedAt: new Date().toLocaleString('zh-HK', { hour12: false }),
      district: st.currentDistrict,
      spawnLabel: DISTRICTS[st.currentDistrict].name[lang],
      timeOfDay: st.timeOfDay,
      hourOfDay: st.hourOfDay,
      season: st.season,
      weather: st.weather,
      playerPosition: st.playerPosition,
      playerYaw: st.playerYaw,
      photoCount: st.photos.length,
    };
    persistSaves(saves);
    set({ saves, activeSlotId: slotId });
  },

  deleteSaveSlot: (slotId) => {
    const saves = [...get().saves];
    saves[slotId] = null;
    persistSaves(saves);
    set({ saves });
  },

  returnToTitle: () => {
    set({ screen: 'title', modal: 'none', transit: null });
  },

  setTimeOfDay: (timeOfDay) => {
    const solar = get().solarInfo;
    set({
      timeOfDay,
      hourOfDay: presetToHour(timeOfDay, solar),
      liveTimeSync: false,
    });
  },

  setHourOfDay: (hour) => {
    const norm = ((hour % 24) + 24) % 24;
    const solar = get().solarInfo;
    set({
      hourOfDay: norm,
      timeOfDay: hourToTimeOfDay(norm, solar),
      liveTimeSync: false,
    });
  },

  useLiveHongKongTime: () => {
    const hk = getHongKongNow();
    const solar = computeHKSolarTimes(hk.year, hk.month, hk.day);
    set({
      hourOfDay: hk.decimalHour,
      timeOfDay: hourToTimeOfDay(hk.decimalHour, solar),
      season: hk.season,
      hkDateString: hk.dateString,
      solarInfo: solar,
      liveTimeSync: true,
    });
  },

  setSeason: (season) => set({ season }),
  setWeather: (weather) => set({ weather }),

  cycleCameraMode: () => {
    const order: CameraMode[] = ['third', 'first', 'cinematic'];
    const cur = get().cameraMode;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    set({ cameraMode: next });
  },

  setCameraMode: (cameraMode) => set({ cameraMode }),

  syncPlayerTransform: (
    playerPosition,
    playerYaw,
    nearbyLandmark,
    currentStreet,
    playerPosture = 'idle',
    nearbySeatLabel = null
  ) => {
    set({ playerPosition, playerYaw, nearbyLandmark, currentStreet, playerPosture, nearbySeatLabel });
  },

  setWaypoint: (waypoint) => set({ waypoint }),

  teleportInDistrict: (pos, yaw, label) => {
    set((prev) => ({
      modal: 'none',
      playerPosition: pos,
      playerYaw: yaw,
      teleportNonce: prev.teleportNonce + 1,
    }));
    if (label) {
      get().showToast(label);
    }
  },

  travelToDistrict: (to, mode) => {
    const from = get().currentDistrict;
    if (from === to) return;
    set({
      modal: 'none',
      transit: { active: true, mode, from, to },
    });
    window.setTimeout(() => {
      get().finishTransit();
    }, 2600);
  },

  finishTransit: () => {
    const tr = get().transit;
    if (!tr) return;
    const dest = DISTRICTS[tr.to];
    set((prev) => ({
      currentDistrict: tr.to,
      playerPosition: [...dest.defaultSpawn],
      playerYaw: dest.defaultYaw,
      teleportNonce: prev.teleportNonce + 1,
      transit: null,
    }));
    const st = get();
    if (st.screen === 'playing') {
      st.saveToSlot(st.activeSlotId);
    }
  },

  requestPhotoCapture: () => set((s) => ({ captureRequested: s.captureRequested + 1 })),

  addCapturedPhoto: (dataUrl) => {
    const st = get();
    const photo: CapturedPhoto = {
      id: `frame_${Date.now()}`,
      dataUrl,
      district: st.currentDistrict,
      timeLabel: `${st.hkDateString} ${formatDecimalHour(st.hourOfDay)}`,
      season: st.season,
      weather: st.weather,
      timestamp: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
    };
    set({ photos: [photo, ...st.photos] });
  },

  showToast: (msg) => {
    set({ toastMessage: msg });
    window.setTimeout(() => {
      if (get().toastMessage === msg) {
        set({ toastMessage: null });
      }
    }, 2800);
  },
}));
