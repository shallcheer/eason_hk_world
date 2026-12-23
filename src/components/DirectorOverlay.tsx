import React, { useEffect, useState } from 'react';
import {
  Camera,
  Circle,
  Clapperboard,
  Download,
  Eye,
  Film,
  Grid,
  Lock,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sliders,
  Square,
  Sun,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import {
  AudioStemLevels,
  DirectorRigMode,
  formatTimecode24,
  lensMmToVerticalFov,
  MV_30S_SIX_SHOTS,
  SafeFrameAspect,
  useDirectorStore,
  VirtualLensMm,
} from '../store/directorStore';
import { useGameStore } from '../store/gameStore';

const LENS_OPTIONS: VirtualLensMm[] = [24, 35, 50, 85];
const RIG_OPTIONS: { id: DirectorRigMode; label: string }[] = [
  { id: 'follow', label: '跟拍機' },
  { id: 'ots', label: '肩後反打' },
  { id: 'pov', label: '主觀 POV' },
  { id: 'fixed_tripod', label: '固定腳架' },
  { id: 'telephoto_street', label: '街對面長焦' },
  { id: 'dolly_rail', label: '滑軌推拉' },
];
const ASPECT_OPTIONS: SafeFrameAspect[] = ['off', '2.35:1', '16:9', '9:16'];

export const DirectorOverlay: React.FC = () => {
  const {
    directorOpen,
    isRecording,
    isPlaying,
    loopAB,
    playheadFrame,
    activeTakeId,
    takes,
    lensMm,
    rigMode,
    dollyOffset,
    orbitAngleDeg,
    eyelineHeight,
    lookTarget,
    showBlockingGuides,
    lockShotLighting,
    fillRimBoost,
    stems,
    safeFrame,
    showThirdsGrid,
    hideWorldHudInDirector,
    silentScreening,
    autoCut6Shot,
    continuityChecklist,
    toggleDirector,
    startRecording,
    stopRecording,
    addBeatMarker,
    selectTake,
    setPlaying,
    setPlayheadFrame,
    stepFrame,
    setLoopAB,
    setLensMm,
    setRigMode,
    setDollyOffset,
    setOrbitAngleDeg,
    setEyelineHeight,
    setLookTarget,
    toggleBlockingGuides,
    setLockShotLighting,
    toggleFillRimBoost,
    setStemLevel,
    setSafeFrame,
    toggleThirdsGrid,
    toggleHideWorldHud,
    toggleSilentScreening,
    toggleAutoCut6Shot,
    toggleContinuityItem,
    jumpToMvShot,
    runDeterministic24fpsSampleExport,
  } = useDirectorStore();

  const { hourOfDay, settings, showToast } = useGameStore();
  const [subTab, setSubTab] = useState<'camera' | 'blocking' | 'audio' | 'mv6shot'>('mv6shot');
  const [markerInput, setMarkerInput] = useState('');

  const activeTake = takes.find((t) => t.id === activeTakeId) ?? takes[0];
  const maxFrame = Math.max(0, (activeTake?.frames.length ?? 1) - 1);

  // Deterministic 24fps replay stepper (Task O02 & P02: auto-switches 6-shot lens/rig on shot boundaries!)
  useEffect(() => {
    if (!directorOpen || !isPlaying || isRecording) return;
    const id = window.setInterval(() => {
      const st = useDirectorStore.getState();
      const tk = st.takes.find((t) => t.id === st.activeTakeId);
      const max = Math.max(0, (tk?.frames.length ?? 1) - 1);
      if (max <= 0) return;
      const start = st.loopAB ? st.loopAB[0] : 0;
      const end = st.loopAB ? Math.min(max, st.loopAB[1]) : max;
      const next = st.playheadFrame + 1;
      const targetFrame = next > end ? start : next;
      st.setPlayheadFrame(targetFrame);
      if (st.autoCut6Shot && tk?.id === 'take_mv30_6shot') {
        const shot = MV_30S_SIX_SHOTS.find((s) => targetFrame >= s.startFrame && targetFrame < s.endFrame);
        if (shot && (st.lensMm !== shot.lensMm || st.rigMode !== shot.rigMode || st.orbitAngleDeg !== shot.orbitAngleDeg)) {
          st.setLensMm(shot.lensMm);
          st.setRigMode(shot.rigMode);
          st.setOrbitAngleDeg(shot.orbitAngleDeg);
          st.setLookTarget(shot.lookTarget);
        }
      }
    }, 1000 / 24);
    return () => window.clearInterval(id);
  }, [directorOpen, isPlaying, isRecording]);

  if (!directorOpen) return null;

  const exportEdlAndManifest = () => {
    const res = runDeterministic24fpsSampleExport();
    const blob = new Blob([res.edlText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTake.sceneNo}_${activeTake.shotNo}_${activeTake.takeNo}_24fps.edl`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已匯出 24fps EDL 剪輯清單（${res.frames} 幀 · 預估母版 ${res.estMb} MB）`);
  };

  // Safe frame geometry computation (Task O08)
  const renderSafeFrameGuides = () => {
    if (safeFrame === 'off' && !showThirdsGrid && !showBlockingGuides) return null;
    return (
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 35 }}>
        {safeFrame === '2.35:1' && (
          <>
            <div style={{ position: 'absolute', top: '11%', left: 0, right: 0, borderTop: '1px dashed rgba(248, 212, 147, 0.7)' }} />
            <div style={{ position: 'absolute', bottom: '11%', left: 0, right: 0, borderBottom: '1px dashed rgba(248, 212, 147, 0.7)' }} />
            <div style={{ position: 'absolute', top: '11.5%', right: 18, fontSize: 10, fontFamily: 'monospace', color: '#f8d493' }}>
              2.35:1 SCOPE SAFE
            </div>
          </>
        )}
        {safeFrame === '16:9' && (
          <div
            style={{
              position: 'absolute',
              inset: '4% 4%',
              border: '1px dashed rgba(96, 165, 250, 0.65)',
            }}
          >
            <span style={{ position: 'absolute', top: 4, right: 8, fontSize: 10, fontFamily: 'monospace', color: '#93c5fd' }}>
              16:9 HD ACTION SAFE
            </span>
          </div>
        )}
        {safeFrame === '9:16' && (
          <div
            style={{
              position: 'absolute',
              top: '3%',
              bottom: '3%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: 'min(50vh, 90vw)',
              border: '1.5px dashed rgba(91, 232, 169, 0.85)',
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.34)',
            }}
          >
            <span style={{ position: 'absolute', top: 6, left: 8, fontSize: 10, fontFamily: 'monospace', color: '#6ee7b7' }}>
              9:16 豎屏安全框（保眼睛與手機字）
            </span>
          </div>
        )}
        {showThirdsGrid && (
          <>
            <div style={{ position: 'absolute', top: '33.3%', left: 0, right: 0, borderTop: '1px solid rgba(255,255,255,0.14)' }} />
            <div style={{ position: 'absolute', top: '66.6%', left: 0, right: 0, borderTop: '1px solid rgba(255,255,255,0.14)' }} />
            <div style={{ position: 'absolute', left: '33.3%', top: 0, bottom: 0, borderLeft: '1px solid rgba(255,255,255,0.14)' }} />
            <div style={{ position: 'absolute', left: '66.6%', top: 0, bottom: 0, borderLeft: '1px solid rgba(255,255,255,0.14)' }} />
          </>
        )}
        {showBlockingGuides && (
          <div
            style={{
              position: 'absolute',
              top: '44%',
              left: '20%',
              right: '20%',
              borderTop: '1.5px dotted rgba(244, 114, 182, 0.8)',
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 10,
              fontFamily: 'monospace',
              color: '#f9a8d4',
              paddingTop: 3,
            }}
          >
            <span>180° 軸線 · 眼高 {eyelineHeight.toFixed(2)}m</span>
            <span>看向目標：{lookTarget}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {renderSafeFrameGuides()}

      {/* Bottom Cinema Director Dock (Tasks O01-O09) */}
      <div
        className="hk-glass-strong"
        style={{
          position: 'fixed',
          left: '50%',
          transform: 'translateX(-50%)',
          bottom: 14,
          zIndex: 55,
          width: 'min(940px, 95vw)',
          borderRadius: 14,
          border: '1px solid rgba(217, 167, 96, 0.5)',
          padding: '10px 14px',
          color: '#f4efe6',
          pointerEvents: 'auto',
          boxShadow: '0 22px 60px rgba(0,0,0,0.8)',
        }}
      >
        {/* Row 1: Slate Header, Take Switcher, Record/Play, Timecode, Export */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clapperboard size={16} color="#f5c67a" />
            <span style={{ fontFamily: 'monospace', fontSize: 12.5, fontWeight: 700, color: '#f8d493' }}>
              {activeTake.sceneNo} / {activeTake.shotNo} / {activeTake.takeNo}
            </span>
            <select
              value={activeTake.id}
              onChange={(e) => selectTake(e.target.value)}
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 6,
                color: '#e2e8f0',
                fontSize: 11,
                padding: '2px 6px',
              }}
            >
              {takes.map((tk) => (
                <option key={tk.id} value={tk.id} style={{ background: '#0b111c' }}>
                  {tk.sceneNo}-{tk.takeNo} ({tk.frames.length}f)
                </option>
              ))}
            </select>
            <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#6ee7b7', background: 'rgba(6,78,59,0.5)', padding: '2px 7px', borderRadius: 6 }}>
              TC {formatTimecode24(playheadFrame)} · 24fps
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            {!isRecording ? (
              <button onClick={() => startRecording()} style={{ ...ctrlBtn, color: '#fca5a5', borderColor: 'rgba(239,68,68,0.45)' }} title="錄製一次演出（不改玩家存檔）">
                <Circle size={11} fill="#ef4444" /> 錄製條次
              </button>
            ) : (
              <button onClick={stopRecording} style={{ ...ctrlBtn, background: 'rgba(220,38,38,0.35)', color: '#fff' }}>
                <Square size={11} fill="#fff" /> 停止錄製
              </button>
            )}
            <button onClick={() => stepFrame(-1)} style={ctrlBtn} title="上一幀 (-1f)"><SkipBack size={12} /></button>
            <button
              onClick={() => setPlaying(!isPlaying)}
              disabled={isRecording}
              style={{ ...ctrlBtn, background: isPlaying ? 'rgba(91,232,169,0.22)' : undefined, color: '#6ee7b7' }}
            >
              {isPlaying ? <Pause size={12} /> : <Play size={12} />} {isPlaying ? '暫停' : '回放'}
            </button>
            <button onClick={() => stepFrame(1)} style={ctrlBtn} title="下一幀 (+1f)"><SkipForward size={12} /></button>
            <button
              onClick={() =>
                setLoopAB(loopAB ? null : [Math.max(0, playheadFrame - 24), Math.min(maxFrame, playheadFrame + 24)])
              }
              style={{ ...ctrlBtn, color: loopAB ? '#fde68a' : undefined }}
              title="設定前後 1 秒循環點"
            >
              {loopAB ? `循環 ${loopAB[0]}-${loopAB[1]}` : 'A-B 循環'}
            </button>
            <button onClick={exportEdlAndManifest} style={{ ...ctrlBtn, color: '#fde68a', borderColor: 'rgba(217,167,96,0.5)' }}>
              <Download size={12} /> 匯出 24fps EDL
            </button>
            <button onClick={toggleHideWorldHud} style={ctrlBtn} title="隱藏遊戲 HUD">
              <Eye size={12} /> {hideWorldHudInDirector ? '顯示HUD' : '淨畫'}
            </button>
            <button onClick={() => toggleDirector(false)} style={ctrlBtn} title="關閉導演模式">
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Row 2: Frame Scrubber & Beat Markers (O02) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
          <input
            type="range"
            min={0}
            max={Math.max(1, maxFrame)}
            value={playheadFrame}
            onChange={(e) => {
              setPlaying(false);
              setPlayheadFrame(Number(e.target.value));
            }}
            style={{ flex: 1, accentColor: '#d9a760', cursor: 'pointer' }}
          />
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              value={markerInput}
              onChange={(e) => setMarkerInput(e.target.value)}
              placeholder="加場記拍點..."
              style={{
                width: 106,
                padding: '3px 7px',
                borderRadius: 6,
                border: '1px solid rgba(255,255,255,0.14)',
                background: 'rgba(255,255,255,0.05)',
                color: '#fff',
                fontSize: 10.5,
              }}
            />
            <button
              onClick={() => {
                if (!markerInput.trim()) return;
                addBeatMarker(markerInput.trim());
                setMarkerInput('');
              }}
              style={ctrlBtn}
            >
              標記
            </button>
          </div>
        </div>

        {activeTake.beatMarkers.length > 0 && (
          <div style={{ display: 'flex', gap: 5, overflowX: 'auto', marginTop: 6, paddingBottom: 2 }}>
            {activeTake.beatMarkers.map((b, i) => (
              <button
                key={`${b.frame}_${i}`}
                onClick={() => {
                  setPlaying(false);
                  setPlayheadFrame(b.frame);
                }}
                style={{
                  padding: '2px 7px',
                  borderRadius: 999,
                  border: '1px solid rgba(217,167,96,0.3)',
                  background: Math.abs(playheadFrame - b.frame) <= 2 ? 'rgba(217,167,96,0.28)' : 'rgba(255,255,255,0.04)',
                  color: '#f8d493',
                  fontSize: 10,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                [{formatTimecode24(b.frame).slice(6)}] {b.label}
              </button>
            ))}
          </div>
        )}

        {/* Row 3: Sub-tabs for Camera/Lenses (O03, O08), Blocking/Light (O04, O05), Audio Stems (O07) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <button onClick={() => setSubTab('mv6shot')} style={subTab === 'mv6shot' ? activeSubTabBtn : ctrlBtn}>
              <Film size={11} /> 30s六鏡試拍 (P01-P03)
            </button>
            <button onClick={() => setSubTab('camera')} style={subTab === 'camera' ? activeSubTabBtn : ctrlBtn}>
              <Camera size={11} /> 機位與鏡頭 (O03/O08)
            </button>
            <button onClick={() => setSubTab('blocking')} style={subTab === 'blocking' ? activeSubTabBtn : ctrlBtn}>
              <Sun size={11} /> 調度與鎖光 (O04/O05)
            </button>
            <button onClick={() => setSubTab('audio')} style={subTab === 'audio' ? activeSubTabBtn : ctrlBtn}>
              <Volume2 size={11} /> 48kHz 分軌 (O07)
            </button>
          </div>

          {subTab === 'mv6shot' && (
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 7, marginTop: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {MV_30S_SIX_SHOTS.map((shot) => {
                    const active =
                      activeTake.id === 'take_mv30_6shot' &&
                      playheadFrame >= shot.startFrame &&
                      playheadFrame < shot.endFrame;
                    return (
                      <button
                        key={shot.id}
                        onClick={() => jumpToMvShot(shot.id)}
                        style={active ? activeSubTabBtn : ctrlBtn}
                        title={`${shot.lensMm}mm · ${shot.actingBeat}${shot.jCutNote ? ` · ${shot.jCutNote}` : ''}`}
                      >
                        {shot.id} {shot.title}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button onClick={toggleSilentScreening} style={silentScreening ? activeSubTabBtn : ctrlBtn}>
                    {silentScreening ? '默片試映中（無配樂）' : 'P01 無音樂默片試映'}
                  </button>
                  <button onClick={toggleAutoCut6Shot} style={autoCut6Shot ? activeSubTabBtn : ctrlBtn}>
                    {autoCut6Shot ? '6鏡自動切鏡：開' : '6鏡自動切鏡：關'}
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 10.5, color: '#cbd5e1' }}>
                {continuityChecklist.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => toggleContinuityItem(c.id)}
                    style={{
                      ...ctrlBtn,
                      fontSize: 10,
                      padding: '2px 7px',
                      borderColor: c.checked ? 'rgba(91,232,169,0.5)' : 'rgba(255,255,255,0.14)',
                      color: c.checked ? '#6ee7b7' : '#94a3b8',
                    }}
                  >
                    {c.checked ? '☑' : '☐'} {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {subTab === 'camera' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 3 }}>
                {LENS_OPTIONS.map((mm) => (
                  <button key={mm} onClick={() => setLensMm(mm)} style={lensMm === mm ? activeSubTabBtn : ctrlBtn}>
                    {mm}mm
                  </button>
                ))}
              </div>
              <span style={{ fontSize: 10, color: '#94a3b8' }}>VFOV {lensMmToVerticalFov(lensMm)}°</span>
              <select
                value={rigMode}
                onChange={(e) => setRigMode(e.target.value as DirectorRigMode)}
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 6, color: '#fff', fontSize: 11, padding: '3px 6px' }}
              >
                {RIG_OPTIONS.map((r) => (
                  <option key={r.id} value={r.id} style={{ background: '#0b111c' }}>{r.label}</option>
                ))}
              </select>
              <label style={{ fontSize: 10.5, display: 'flex', alignItems: 'center', gap: 4 }}>
                機位角
                <input type="range" min={-180} max={180} value={orbitAngleDeg} onChange={(e) => setOrbitAngleDeg(Number(e.target.value))} style={{ width: 62, accentColor: '#d9a760' }} />
              </label>
              <label style={{ fontSize: 10.5, display: 'flex', alignItems: 'center', gap: 4 }}>
                滑軌
                <input type="range" min={-6} max={6} step={0.2} value={dollyOffset} onChange={(e) => setDollyOffset(Number(e.target.value))} style={{ width: 52, accentColor: '#d9a760' }} />
              </label>
              <div style={{ display: 'flex', gap: 3 }}>
                {ASPECT_OPTIONS.map((a) => (
                  <button key={a} onClick={() => setSafeFrame(a)} style={safeFrame === a ? activeSubTabBtn : ctrlBtn}>
                    {a === 'off' ? '無框' : a}
                  </button>
                ))}
              </div>
              <button onClick={toggleThirdsGrid} style={showThirdsGrid ? activeSubTabBtn : ctrlBtn} title="三分線">
                <Grid size={11} />
              </button>
            </div>
          )}

          {subTab === 'blocking' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button onClick={toggleBlockingGuides} style={showBlockingGuides ? activeSubTabBtn : ctrlBtn}>
                <Sliders size={11} /> 180° 軸線標尺
              </button>
              <label style={{ fontSize: 10.5, display: 'flex', alignItems: 'center', gap: 4 }}>
                眼高 {eyelineHeight.toFixed(2)}m
                <input type="range" min={1.5} max={1.8} step={0.02} value={eyelineHeight} onChange={(e) => setEyelineHeight(Number(e.target.value))} style={{ width: 64, accentColor: '#d9a760' }} />
              </label>
              <select
                value={lookTarget}
                onChange={(e) => setLookTarget(e.target.value as typeof lookTarget)}
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 6, color: '#fff', fontSize: 11, padding: '3px 6px' }}
              >
                <option value="actor_self" style={{ background: '#0b111c' }}>看向主角</option>
                <option value="actor_partner" style={{ background: '#0b111c' }}>看向對手位</option>
                <option value="clock_tower" style={{ background: '#0b111c' }}>看向七號鐘樓</option>
                <option value="ifc_crown" style={{ background: '#0b111c' }}>看向 IFC 塔冠</option>
              </select>
              <button
                onClick={() => setLockShotLighting(!lockShotLighting, hourOfDay, settings.exposureBias)}
                style={lockShotLighting ? activeSubTabBtn : ctrlBtn}
              >
                {lockShotLighting ? <Lock size={11} /> : <Unlock size={11} />} {lockShotLighting ? '已鎖定同場光色' : '鎖定同場日照/EV'}
              </button>
              <button onClick={toggleFillRimBoost} style={fillRimBoost ? activeSubTabBtn : ctrlBtn}>
                <Film size={11} /> {fillRimBoost ? '眼神/輪廓補光開' : '眼神補光'}
              </button>
            </div>
          )}

          {subTab === 'audio' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {(
                [
                  { k: 'dialogue', label: '對白' },
                  { k: 'ambience', label: '環境' },
                  { k: 'foley', label: '腳步衣料' },
                  { k: 'octopusBeep', label: '拍卡嘟聲' },
                  { k: 'music', label: '配樂' },
                ] as { k: keyof AudioStemLevels; label: string }[]
              ).map((st) => (
                <label key={st.k} style={{ fontSize: 10.5, display: 'flex', alignItems: 'center', gap: 4 }}>
                  {st.label}
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={stems[st.k]}
                    onChange={(e) => setStemLevel(st.k, Number(e.target.value))}
                    style={{ width: 56, accentColor: '#6ee7b7' }}
                  />
                </label>
              ))}
              <span style={{ fontSize: 10, color: '#94a3b8' }}>校驗：{activeTake.checksum}</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

const ctrlBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '4px 8px',
  borderRadius: 7,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.05)',
  color: '#e2e8f0',
  fontSize: 11,
  cursor: 'pointer',
};

const activeSubTabBtn: React.CSSProperties = {
  ...ctrlBtn,
  borderColor: 'rgba(217,167,96,0.58)',
  background: 'rgba(217,167,96,0.24)',
  color: '#fde68a',
};
