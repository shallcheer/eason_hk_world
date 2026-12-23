import { create } from 'zustand';
import type { WeatherType } from '../data/worldData';
import type { FloorLayer } from '../scene/grade';

export type VirtualLensMm = 24 | 35 | 50 | 85;
export type DirectorRigMode = 'follow' | 'ots' | 'pov' | 'fixed_tripod' | 'telephoto_street' | 'dolly_rail';
export type SafeFrameAspect = 'off' | '2.35:1' | '16:9' | '9:16';

export interface RecordedKeyframe {
  frame: number;
  t: number; // seconds at 24fps
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hourOfDay: number;
  weather: WeatherType;
  floorLayer: FloorLayer;
  posture: 'stand' | 'sit';
  eventTag?: string;
}

export interface DirectorTake {
  id: string;
  sceneNo: string;
  shotNo: string;
  takeNo: string;
  createdAt: string;
  buildVersion: string;
  weatherSeed: number;
  fps: 24;
  frames: RecordedKeyframe[];
  beatMarkers: { frame: number; label: string }[];
  checksum: string;
}

export interface AudioStemLevels {
  dialogue: number;
  ambience: number;
  foley: number;
  octopusBeep: number;
  music: number;
}

interface DirectorState {
  directorOpen: boolean;
  isRecording: boolean;
  isPlaying: boolean;
  loopAB: [number, number] | null;
  playheadFrame: number;
  activeTakeId: string | null;
  takes: DirectorTake[];

  // Task O03: Virtual camera & lenses
  lensMm: VirtualLensMm;
  rigMode: DirectorRigMode;
  dollyOffset: number; // -6..+6m along rail
  orbitAngleDeg: number; // -180..180 for multi-angle replay

  // Task O04: Two-person blocking
  eyelineHeight: number; // 1.58..1.72
  lookTarget: 'actor_self' | 'actor_partner' | 'clock_tower' | 'ifc_crown';
  showBlockingGuides: boolean;

  // Task O05: Shot lighting lock
  lockShotLighting: boolean;
  lockedHour: number;
  lockedEv: number;
  fillRimBoost: boolean;

  // Task O07: Audio stems (48kHz slate)
  stems: AudioStemLevels;

  // Task O08: Safe frames & clean output
  safeFrame: SafeFrameAspect;
  showThirdsGrid: boolean;
  hideWorldHudInDirector: boolean;

  // Task O06: Captured 24fps proxy frames
  capturedFramesCount: number;
  isCapturingSequence: boolean;

  // Actions
  toggleDirector: (force?: boolean) => void;
  startRecording: (sceneNo?: string, shotNo?: string) => void;
  pushRecordedFrame: (kf: Omit<RecordedKeyframe, 'frame' | 't'>) => void;
  stopRecording: () => void;
  addBeatMarker: (label: string) => void;
  selectTake: (id: string) => void;
  setPlaying: (playing: boolean) => void;
  setPlayheadFrame: (frame: number) => void;
  stepFrame: (delta: number) => void;
  setLoopAB: (range: [number, number] | null) => void;
  setLensMm: (mm: VirtualLensMm) => void;
  setRigMode: (mode: DirectorRigMode) => void;
  setDollyOffset: (v: number) => void;
  setOrbitAngleDeg: (v: number) => void;
  setEyelineHeight: (v: number) => void;
  setLookTarget: (t: DirectorState['lookTarget']) => void;
  toggleBlockingGuides: () => void;
  setLockShotLighting: (lock: boolean, hour?: number, ev?: number) => void;
  toggleFillRimBoost: () => void;
  setStemLevel: (key: keyof AudioStemLevels, value: number) => void;
  setSafeFrame: (aspect: SafeFrameAspect) => void;
  toggleThirdsGrid: () => void;
  toggleHideWorldHud: () => void;
  runDeterministic24fpsSampleExport: () => { frames: number; estMb: number; edlText: string };
}

/** Task O03: Equivalent vertical FOV on 35mm full-frame sensor (24mm height) */
export function lensMmToVerticalFov(mm: VirtualLensMm): number {
  const rad = 2 * Math.atan(24 / (2 * mm));
  return Math.round((rad * 180) / Math.PI * 10) / 10;
}

/** Task O02: Format 24fps SMPTE Timecode HH:MM:SS:FF */
export function formatTimecode24(frame: number): string {
  const f = Math.max(0, Math.floor(frame));
  const ff = f % 24;
  const totalSec = Math.floor(f / 24);
  const ss = totalSec % 60;
  const mm = Math.floor(totalSec / 60) % 60;
  const hh = Math.floor(totalSec / 3600);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(hh)}:${p(mm)}:${p(ss)}:${p(ff)}`;
}

function quickHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `FNV-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

/** Seeded 30-second 6-shot demo take for《十面埋伏》so director replay works immediately */
function createSampleAmbushTake(): DirectorTake {
  const frames: RecordedKeyframe[] = [];
  for (let i = 0; i <= 144; i++) {
    const t = i / 24;
    const progress = i / 144;
    frames.push({
      frame: i,
      t,
      x: 138 + progress * 22,
      y: 0.4,
      z: -482 - progress * 24,
      yaw: 0.32 + Math.sin(progress * Math.PI) * 0.45,
      pitch: -0.04,
      hourOfDay: 19.45,
      weather: 'damp',
      floorLayer: 'ground',
      posture: 'stand',
      eventTag:
        i === 24
          ? '拍卡過閘（嘟！）'
          : i === 60
            ? '手機草稿逐字刪除'
            : i === 108
              ? '隔窗錯身回頭'
              : undefined,
    });
  }
  return {
    id: 'take_sample_ambush',
    sceneNo: 'SC-07',
    shotNo: 'SH-01',
    takeNo: 'TK-01',
    createdAt: '2026-12-20 19:27',
    buildVersion: '0.2.0-hk',
    weatherSeed: 20261224,
    fps: 24,
    frames,
    beatMarkers: [
      { frame: 0, label: '00s 碼頭遠景定方向' },
      { frame: 24, label: '01s 八達通拍卡手部' },
      { frame: 60, label: '02.5s 手機草稿猶豫刪除' },
      { frame: 108, label: '04.5s 反打回頭錯身' },
      { frame: 140, label: '05.8s 空座餘響' },
    ],
    checksum: quickHash('take_sample_ambush_145'),
  };
}

const SAMPLE_TAKE = createSampleAmbushTake();

export const useDirectorStore = create<DirectorState>((set, get) => ({
  directorOpen: false,
  isRecording: false,
  isPlaying: false,
  loopAB: null,
  playheadFrame: 0,
  activeTakeId: SAMPLE_TAKE.id,
  takes: [SAMPLE_TAKE],

  lensMm: 35,
  rigMode: 'follow',
  dollyOffset: 0,
  orbitAngleDeg: 0,

  eyelineHeight: 1.66,
  lookTarget: 'actor_self',
  showBlockingGuides: false,

  lockShotLighting: false,
  lockedHour: 19.45,
  lockedEv: 0,
  fillRimBoost: false,

  stems: {
    dialogue: 1,
    ambience: 0.75,
    foley: 0.85,
    octopusBeep: 1,
    music: 0.65,
  },

  safeFrame: '2.35:1',
  showThirdsGrid: true,
  hideWorldHudInDirector: false,

  capturedFramesCount: 0,
  isCapturingSequence: false,

  toggleDirector: (force) => {
    const next = typeof force === 'boolean' ? force : !get().directorOpen;
    set({ directorOpen: next, isPlaying: next ? get().isPlaying : false });
  },

  startRecording: (sceneNo = 'SC-07', shotNo = 'SH-02') => {
    const nextNum = get().takes.length + 1;
    const take: DirectorTake = {
      id: `take_${Date.now()}`,
      sceneNo,
      shotNo,
      takeNo: `TK-${String(nextNum).padStart(2, '0')}`,
      createdAt: new Date().toLocaleTimeString('zh-HK', { hour12: false }),
      buildVersion: '0.2.0-hk',
      weatherSeed: 20261224,
      fps: 24,
      frames: [],
      beatMarkers: [{ frame: 0, label: '場記開拍' }],
      checksum: 'RECORDING',
    };
    set({
      isRecording: true,
      isPlaying: false,
      activeTakeId: take.id,
      playheadFrame: 0,
      takes: [take, ...get().takes].slice(0, 12),
    });
  },

  pushRecordedFrame: (kf) => {
    const st = get();
    if (!st.isRecording || !st.activeTakeId) return;
    const idx = st.takes.findIndex((t) => t.id === st.activeTakeId);
    if (idx < 0) return;
    const target = st.takes[idx];
    if (target.frames.length >= 24 * 60) return; // cap 60s per take
    const frame = target.frames.length;
    target.frames.push({ ...kf, frame, t: frame / 24 });
    set({ playheadFrame: frame });
  },

  stopRecording: () => {
    const st = get();
    if (!st.isRecording) return;
    const takes = st.takes.map((t) =>
      t.id === st.activeTakeId
        ? { ...t, checksum: quickHash(`${t.id}_${t.frames.length}_${t.sceneNo}`) }
        : t
    );
    set({ isRecording: false, takes, playheadFrame: 0 });
  },

  addBeatMarker: (label) => {
    const st = get();
    const takes = st.takes.map((t) =>
      t.id === st.activeTakeId
        ? { ...t, beatMarkers: [...t.beatMarkers, { frame: st.playheadFrame, label }] }
        : t
    );
    set({ takes });
  },

  selectTake: (activeTakeId) => set({ activeTakeId, playheadFrame: 0, isPlaying: false, loopAB: null }),
  setPlaying: (isPlaying) => set({ isPlaying }),
  setPlayheadFrame: (frame) => {
    const st = get();
    const take = st.takes.find((t) => t.id === st.activeTakeId);
    const maxF = Math.max(0, (take?.frames.length ?? 1) - 1);
    set({ playheadFrame: Math.max(0, Math.min(maxF, Math.floor(frame))) });
  },
  stepFrame: (delta) => {
    const st = get();
    st.setPlayheadFrame(st.playheadFrame + delta);
  },
  setLoopAB: (loopAB) => set({ loopAB }),
  setLensMm: (lensMm) => set({ lensMm }),
  setRigMode: (rigMode) => set({ rigMode }),
  setDollyOffset: (dollyOffset) => set({ dollyOffset }),
  setOrbitAngleDeg: (orbitAngleDeg) => set({ orbitAngleDeg }),
  setEyelineHeight: (eyelineHeight) => set({ eyelineHeight }),
  setLookTarget: (lookTarget) => set({ lookTarget }),
  toggleBlockingGuides: () => set({ showBlockingGuides: !get().showBlockingGuides }),
  setLockShotLighting: (lockShotLighting, hour, ev) =>
    set({
      lockShotLighting,
      lockedHour: typeof hour === 'number' ? hour : get().lockedHour,
      lockedEv: typeof ev === 'number' ? ev : get().lockedEv,
    }),
  toggleFillRimBoost: () => set({ fillRimBoost: !get().fillRimBoost }),
  setStemLevel: (key, value) => set({ stems: { ...get().stems, [key]: value } }),
  setSafeFrame: (safeFrame) => set({ safeFrame }),
  toggleThirdsGrid: () => set({ showThirdsGrid: !get().showThirdsGrid }),
  toggleHideWorldHud: () => set({ hideWorldHudInDirector: !get().hideWorldHudInDirector }),

  runDeterministic24fpsSampleExport: () => {
    const st = get();
    const take = st.takes.find((t) => t.id === st.activeTakeId) ?? st.takes[0];
    const count = Math.max(24, take?.frames.length ?? 144);
    const estMb = Math.round(count * 0.42 * 10) / 10; // ~420KB per 1080p PNG proxy
    const edlLines = [
      `TITLE: EASON_HK_WORLD_${take.sceneNo}_${take.shotNo}_${take.takeNo}`,
      `FCM: NON-DROP FRAME (24.000 FPS · 48KHZ AUDIO SLATE)`,
      `001  ${take.id.slice(0, 8).toUpperCase()} V     C        00:00:00:00 ${formatTimecode24(count)} 00:00:00:00 ${formatTimecode24(count)}`,
      `* LENS: ${st.lensMm}MM (VFOV ${lensMmToVerticalFov(st.lensMm)}DEG) | RIG: ${st.rigMode} | SAFE: ${st.safeFrame}`,
      `* STEMS (48KHZ): DLG=${st.stems.dialogue} AMB=${st.stems.ambience} FOL=${st.stems.foley} OCT=${st.stems.octopusBeep} MUS=${st.stems.music}`,
      `* CHECKSUM: ${take.checksum} | EST_DISK_1080P_PNG: ${estMb} MB`,
      ...take.beatMarkers.map((b) => `* MARKER ${formatTimecode24(b.frame)} - ${b.label}`),
    ];
    set({ capturedFramesCount: count });
    return { frames: count, estMb, edlText: edlLines.join('\n') };
  },
}));
