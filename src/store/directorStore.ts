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

export interface MvShotSpec {
  id: string;
  title: string;
  startFrame: number;
  endFrame: number;
  lensMm: VirtualLensMm;
  rigMode: DirectorRigMode;
  orbitAngleDeg: number;
  lookTarget: 'actor_self' | 'actor_partner' | 'clock_tower' | 'ifc_crown';
  actingBeat: string;
  jCutNote?: string;
}

export const MV_30S_SIX_SHOTS: MvShotSpec[] = [
  {
    id: 'SH-01',
    title: '0–4s 碼頭遠景定方向',
    startFrame: 0,
    endFrame: 96,
    lensMm: 24,
    rigMode: 'fixed_tripod',
    orbitAngleDeg: -38,
    lookTarget: 'clock_tower',
    actingBeat: '緩步走近七號碼頭，抬眼看鐘樓 19:27',
  },
  {
    id: 'SH-02',
    title: '4–8s 拍卡手部',
    startFrame: 96,
    endFrame: 192,
    lensMm: 50,
    rigMode: 'ots',
    orbitAngleDeg: 28,
    lookTarget: 'actor_self',
    actingBeat: '手腕靠近八達通讀卡器，微頓半拍',
    jCutNote: '拍卡「嘟」聲提前 12 幀 (03.5s) 切入',
  },
  {
    id: 'SH-03',
    title: '8–13s 手機草稿',
    startFrame: 192,
    endFrame: 312,
    lensMm: 35,
    rigMode: 'pov',
    orbitAngleDeg: 0,
    lookTarget: 'actor_self',
    actingBeat: '猶豫打字「我到了」後逐字刪除，收起手機',
  },
  {
    id: 'SH-04',
    title: '13–19s 隔窗錯身',
    startFrame: 312,
    endFrame: 456,
    lensMm: 85,
    rigMode: 'telephoto_street',
    orbitAngleDeg: 64,
    lookTarget: 'actor_partner',
    actingBeat: '兩人於碼頭長廊與人流間錯身，前景車身遮擋切點',
    jCutNote: '電車/巴士過境遮擋作自然剪接點',
  },
  {
    id: 'SH-05',
    title: '19–25s 反打回頭',
    startFrame: 456,
    endFrame: 600,
    lensMm: 50,
    rigMode: 'ots',
    orbitAngleDeg: -148,
    lookTarget: 'actor_partner',
    actingBeat: '停步回頭張望，想認出對方又怕打擾',
  },
  {
    id: 'SH-06',
    title: '25–30s 空座餘響',
    startFrame: 600,
    endFrame: 720,
    lensMm: 35,
    rigMode: 'dolly_rail',
    orbitAngleDeg: -22,
    lookTarget: 'clock_tower',
    actingBeat: '留白海濱空長椅與維港浪聲，環境聲漸弱收尾',
    jCutNote: '末尾保留 2 秒純維港環境聲與鐘樓餘韻',
  },
];

export interface ContinuityCheckItem {
  id: string;
  label: string;
  checked: boolean;
}

interface DirectorState {
  directorOpen: boolean;
  isRecording: boolean;
  isPlaying: boolean;
  loopAB: [number, number] | null;
  playheadFrame: number;
  activeTakeId: string | null;
  takes: DirectorTake[];

  // Task P01-P03: First 30s 6-Shot MV Previz, Silent Screening & Continuity Checklist
  silentScreening: boolean;
  autoCut6Shot: boolean;
  continuityChecklist: ContinuityCheckItem[];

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
  toggleSilentScreening: () => void;
  toggleAutoCut6Shot: () => void;
  toggleContinuityItem: (id: string) => void;
  jumpToMvShot: (shotId: string) => void;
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

/** Task P02: Full 30.0-second (720 frames @ 24fps) 6-Shot《十面埋伏》MV Previz Take with 2s handle metadata */
function createMv30sSixShotTake(): DirectorTake {
  const frames: RecordedKeyframe[] = [];
  for (let i = 0; i <= 720; i++) {
    const t = i / 24;
    const p = i / 720;
    // Smooth promenade walk from Man Kwong approach -> Pier 7 gate -> Clock Tower bench
    const x = 148 + p * 32;
    const z = -492 - Math.sin(p * Math.PI * 0.85) * 18;
    const yaw =
      i < 192
        ? -0.35
        : i < 312
          ? -0.22
          : i < 456
            ? -0.45
            : i < 600
              ? 2.65 // Turn back!
              : -0.38;
    frames.push({
      frame: i,
      t,
      x,
      y: 0.2,
      z,
      yaw,
      pitch: i >= 192 && i < 312 ? 0.24 : -0.04,
      hourOfDay: 19.45 + (t / 3600),
      weather: 'damp',
      floorLayer: 'ground',
      posture: i >= 640 ? 'sit' : 'stand',
      eventTag:
        i === 84
          ? 'J-Cut: 拍卡聲提前切入'
          : i === 96
            ? 'SH-02 八達通拍卡手部'
            : i === 192
              ? 'SH-03 手機草稿逐字刪除'
              : i === 312
                ? 'SH-04 隔窗錯身'
                : i === 456
                  ? 'SH-05 反打回頭'
                  : i === 600
                    ? 'SH-06 空座餘響'
                    : undefined,
    });
  }
  return {
    id: 'take_mv30_6shot',
    sceneNo: 'SC-MV01',
    shotNo: '6-SHOT',
    takeNo: 'TK-01',
    createdAt: '2026-12-20 19:27',
    buildVersion: '0.2.6-hk',
    weatherSeed: 20261224,
    fps: 24,
    frames,
    beatMarkers: MV_30S_SIX_SHOTS.map((s) => ({ frame: s.startFrame, label: `${s.id} ${s.title}` })),
    checksum: quickHash('take_mv30_6shot_720f'),
  };
}

const MV_30S_TAKE = createMv30sSixShotTake();
const SAMPLE_TAKE = createSampleAmbushTake();

export const useDirectorStore = create<DirectorState>((set, get) => ({
  directorOpen: false,
  isRecording: false,
  isPlaying: false,
  loopAB: null,
  playheadFrame: 0,
  activeTakeId: MV_30S_TAKE.id,
  takes: [MV_30S_TAKE, SAMPLE_TAKE],

  silentScreening: false,
  autoCut6Shot: true,
  continuityChecklist: [
    { id: 'eyeline', label: '正反打視線軸與 180° 方向一致', checked: true },
    { id: 'traffic', label: '靠左行車方向與碼頭人流流向連貫', checked: true },
    { id: 'balance', label: '八達通扣款後餘額前後鏡一致', checked: true },
    { id: 'rain', label: '微濕反光路面與雨傘開合狀態連戲', checked: true },
    { id: 'clock', label: '七號鐘樓指針與手機鎖屏時間同步 (19:27)', checked: true },
    { id: 'props', label: '背包肩帶與持手機手勢無穿插跳變', checked: false },
  ],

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
  toggleSilentScreening: () => {
    const next = !get().silentScreening;
    set({
      silentScreening: next,
      stems: next
        ? { ...get().stems, music: 0, dialogue: 0 }
        : { ...get().stems, music: 0.65, dialogue: 1 },
    });
  },
  toggleAutoCut6Shot: () => set({ autoCut6Shot: !get().autoCut6Shot }),
  toggleContinuityItem: (id) =>
    set({
      continuityChecklist: get().continuityChecklist.map((c) =>
        c.id === id ? { ...c, checked: !c.checked } : c
      ),
    }),
  jumpToMvShot: (shotId) => {
    const shot = MV_30S_SIX_SHOTS.find((s) => s.id === shotId);
    if (!shot) return;
    set({
      activeTakeId: MV_30S_TAKE.id,
      playheadFrame: shot.startFrame,
      lensMm: shot.lensMm,
      rigMode: shot.rigMode,
      orbitAngleDeg: shot.orbitAngleDeg,
      lookTarget: shot.lookTarget,
      loopAB: [shot.startFrame, shot.endFrame],
      isPlaying: false,
    });
  },

  runDeterministic24fpsSampleExport: () => {
    const st = get();
    const take = st.takes.find((t) => t.id === st.activeTakeId) ?? st.takes[0];
    const count = Math.max(24, take?.frames.length ?? 720);
    const estMb = Math.round(count * 0.42 * 10) / 10; // ~420KB per 1080p PNG proxy
    const edlLines = [
      `TITLE: EASON_HK_WORLD_${take.sceneNo}_${take.shotNo}_${take.takeNo}`,
      `FCM: NON-DROP FRAME (24.000 FPS · 48KHZ AUDIO SLATE · +48F HEAD/TAIL HANDLES)`,
      ...(take.id === MV_30S_TAKE.id
        ? MV_30S_SIX_SHOTS.map(
            (s, i) =>
              `00${i + 1}  ${s.id}     V     C        ${formatTimecode24(s.startFrame)} ${formatTimecode24(s.endFrame)} ${formatTimecode24(s.startFrame)} ${formatTimecode24(s.endFrame)}  * ${s.lensMm}MM ${s.rigMode} | ${s.actingBeat}${s.jCutNote ? ` | ${s.jCutNote}` : ''}`
          )
        : [
            `001  ${take.id.slice(0, 8).toUpperCase()} V     C        00:00:00:00 ${formatTimecode24(count)} 00:00:00:00 ${formatTimecode24(count)}`,
          ]),
      `* LENS: ${st.lensMm}MM (VFOV ${lensMmToVerticalFov(st.lensMm)}DEG) | RIG: ${st.rigMode} | SAFE: ${st.safeFrame} | SILENT_SCREENING: ${st.silentScreening}`,
      `* STEMS (48KHZ): DLG=${st.stems.dialogue} AMB=${st.stems.ambience} FOL=${st.stems.foley} OCT=${st.stems.octopusBeep} MUS=${st.stems.music}`,
      `* CHECKSUM: ${take.checksum} | EST_DISK_1080P_PNG: ${estMb} MB`,
      ...take.beatMarkers.map((b) => `* MARKER ${formatTimecode24(b.frame)} - ${b.label}`),
    ];
    set({ capturedFramesCount: count });
    return { frames: count, estMb, edlText: edlLines.join('\n') };
  },
}));
