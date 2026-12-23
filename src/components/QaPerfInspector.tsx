import React, { useEffect, useState } from 'react';
import { Activity, Camera, CheckCircle2, Cpu, Download, Layers, Monitor, X } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { ground } from '../scene/grade';
import { formatDecimalHour } from '../scene/hkAstronomy';

export interface LivePerfTelemetry {
  fps: number;
  p95Ms: number;
  avgMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  pixelRatio: number;
  jsHeapMb: number | null;
}

interface EvidenceShotEntry {
  id: string;
  tag: 'before' | 'after' | 'baseline';
  capturedAt: string;
  position: [number, number, number];
  yawDeg: number;
  focalMm: number;
  hkTime: string;
  weather: string;
  street: string;
  qualityTier: string;
  p95Ms: number;
}

// Shared lightweight ref updated by HongKongCanvas every ~0.4s without triggering heavy React churn
export const livePerfTelemetryRef: { current: LivePerfTelemetry } = {
  current: {
    fps: 60,
    p95Ms: 16.6,
    avgMs: 16.6,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    pixelRatio: 1,
    jsHeapMb: null,
  },
};

/**
 * Tasks B10, I08, I09 & L07:
 * - Live Dual-Machine Performance Benchmark HUD (FPS, P95 frame-time vs Mac Lite 33.3ms / High 16.7ms)
 * - GPU Draw Call / Triangle / Texture / Geometry memory telemetry (I08)
 * - Ground & Slope QA Diagnostics + Wireframe / Clay Greybox inspection toggles (B10)
 * - Live Evidence Shot Recorder exporting camera pose, lens, time, weather & before/after manifest (L07)
 */
export const QaPerfInspector: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const {
    playerPosition,
    playerYaw,
    floorLayer,
    currentStreet,
    nearbyLandmark,
    hourOfDay,
    weather,
    cameraMode,
    settings,
    updateSettings,
    showToast,
  } = useGameStore();

  const [perf, setPerf] = useState<LivePerfTelemetry>(livePerfTelemetryRef.current);
  const [evidenceShots, setEvidenceShots] = useState<EvidenceShotEntry[]>([]);
  const [shotTag, setShotTag] = useState<'baseline' | 'before' | 'after'>('after');

  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setPerf({ ...livePerfTelemetryRef.current });
    }, 350);
    return () => window.clearInterval(id);
  }, [open]);

  if (!open) return null;

  // Task B10: Live ground elevation & local road gradient (%) probe around player
  const [px, py, pz] = playerPosition;
  const hCenter = ground(px, pz);
  const hDx = ground(px + 2, pz) - hCenter;
  const hDz = ground(px, pz + 2) - hCenter;
  const slopePct = Math.round((Math.hypot(hDx, hDz) / 2) * 1000) / 10;
  const footGap = Math.round((py - hCenter) * 100) / 100;

  const targetMs = settings.qualityTier === 'mac_lite' ? 33.3 : 16.7;
  const passBudget = perf.p95Ms <= targetMs;

  const recordEvidenceShot = () => {
    const entry: EvidenceShotEntry = {
      id: `EV-${String(evidenceShots.length + 1).padStart(3, '0')}`,
      tag: shotTag,
      capturedAt: new Date().toISOString(),
      position: [Math.round(px * 100) / 100, Math.round(py * 100) / 100, Math.round(pz * 100) / 100],
      yawDeg: Math.round(((playerYaw * 180) / Math.PI) * 10) / 10,
      focalMm: cameraMode === 'first' ? 35 : 28,
      hkTime: formatDecimalHour(hourOfDay),
      weather,
      street: currentStreet || nearbyLandmark || 'Central HK',
      qualityTier: settings.qualityTier,
      p95Ms: perf.p95Ms,
    };
    setEvidenceShots((prev) => [entry, ...prev].slice(0, 40));
    showToast(`已記錄留證機位 ${entry.id} (${shotTag}) · ${entry.street}`);
  };

  const exportEvidenceManifest = () => {
    const payload = {
      project: 'Eason HK World · 浮城十載',
      exportedAt: new Date().toISOString(),
      benchmark: perf,
      qualityTier: settings.qualityTier,
      shots: evidenceShots,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hk_world_qa_evidence_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已匯出 ${evidenceShots.length} 條實機留證與效能基準 JSON`);
  };

  return (
    <div
      className="hk-glass-strong"
      style={{
        position: 'fixed',
        top: 62,
        left: 16,
        zIndex: 62,
        width: 348,
        borderRadius: 14,
        border: '1px solid rgba(91, 232, 169, 0.45)',
        padding: 12,
        color: '#f1f5f9',
        fontSize: 11.5,
        boxShadow: '0 20px 55px rgba(0,0,0,0.75)',
        pointerEvents: 'auto',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#6ee7b7' }}>
          <Activity size={14} /> 雙機效能基準 · 地面質檢與留證 [F9]
        </div>
        <button
          onClick={onClose}
          style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 2 }}
        >
          <X size={14} />
        </button>
      </div>

      {/* Section 1: Dual-Machine Benchmark (I08, I09) */}
      <div style={boxStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#fde68a' }}>
            <Monitor size={12} /> I09 雙機畫質檔位
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              onClick={() => updateSettings({ qualityTier: 'mac_lite', bloom: false })}
              style={settings.qualityTier === 'mac_lite' ? activePill : pillBtn}
            >
              Mac 輕量 (≤33.3ms)
            </button>
            <button
              onClick={() => updateSettings({ qualityTier: 'high', bloom: true })}
              style={settings.qualityTier === 'high' ? activePill : pillBtn}
            >
              高畫質 (≤16.7ms)
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, fontFamily: 'monospace' }}>
          <div style={statCell}>
            <div style={statLabel}>FPS</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: perf.fps >= 30 ? '#6ee7b7' : '#f87171' }}>
              {perf.fps}
            </div>
          </div>
          <div style={statCell}>
            <div style={statLabel}>P95 幀時</div>
            <div style={{ fontSize: 15, fontWeight: 700, color: passBudget ? '#6ee7b7' : '#fbbf24' }}>
              {perf.p95Ms.toFixed(1)}ms
            </div>
          </div>
          <div style={statCell}>
            <div style={statLabel}>達標狀態</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: passBudget ? '#6ee7b7' : '#fbbf24' }}>
              {passBudget ? '✓ 達標' : `超 ${targetMs}ms`}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#94a3b8', fontFamily: 'monospace' }}>
          <span>DrawCalls: {perf.drawCalls}</span>
          <span>Tris: {(perf.triangles / 1000).toFixed(1)}k</span>
          <span>Geo/Tex: {perf.geometries}/{perf.textures}</span>
        </div>
        <div style={{ marginTop: 2, display: 'flex', justifyContent: 'space-between', fontSize: 10.5, color: '#94a3b8', fontFamily: 'monospace' }}>
          <span>DPR: {perf.pixelRatio.toFixed(2)}</span>
          <span>JS Heap: {perf.jsHeapMb ? `${perf.jsHeapMb} MB` : 'N/A'}</span>
        </div>
      </div>

      {/* Section 2: Ground & Slope QA Diagnostics (B10) */}
      <div style={{ ...boxStyle, marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#93c5fd' }}>
            <Layers size={12} /> B10 地面坡度與灰模質檢
          </span>
          <span style={{ fontSize: 10, color: '#cbd5e1', fontFamily: 'monospace' }}>層級: {floorLayer}</span>
        </div>
        <div style={{ fontFamily: 'monospace', fontSize: 10.5, color: '#cbd5e1', lineHeight: 1.5 }}>
          <div>路段：{currentStreet || '中環海濱'} · 座標 ({px.toFixed(1)}, {pz.toFixed(1)})</div>
          <div>
            地表高程 {hCenter.toFixed(2)}m · 坡度{' '}
            <strong style={{ color: slopePct > 12 ? '#fbbf24' : '#6ee7b7' }}>{slopePct}%</strong> · 腳底離地 {footGap}m
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
          <button
            onClick={() => updateSettings({ qaGreyboxMode: !settings.qaGreyboxMode })}
            style={settings.qaGreyboxMode ? activePill : pillBtn}
          >
            <Cpu size={11} /> {settings.qaGreyboxMode ? '無貼圖灰模：開' : '無貼圖灰模對照'}
          </button>
          <button
            onClick={() => updateSettings({ qaWireframeMode: !settings.qaWireframeMode })}
            style={settings.qaWireframeMode ? activePill : pillBtn}
          >
            {settings.qaWireframeMode ? '拓撲線框：開' : '線框檢查'}
          </button>
        </div>
      </div>

      {/* Section 3: Live Evidence Shot Recorder (L07) */}
      <div style={{ ...boxStyle, marginTop: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, color: '#f9a8d4' }}>
            <Camera size={12} /> L07 實機留證紀錄 ({evidenceShots.length})
          </span>
          <div style={{ display: 'flex', gap: 3 }}>
            {(['before', 'after', 'baseline'] as const).map((tg) => (
              <button key={tg} onClick={() => setShotTag(tg)} style={shotTag === tg ? activePill : pillBtn}>
                {tg === 'before' ? '修前' : tg === 'after' ? '修後' : '基線'}
              </button>
            ))}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button onClick={recordEvidenceShot} style={{ ...activePill, flex: 1, justifyContent: 'center' }}>
            <CheckCircle2 size={11} /> 記錄當前機位
          </button>
          <button
            onClick={exportEvidenceManifest}
            disabled={evidenceShots.length === 0}
            style={{ ...pillBtn, opacity: evidenceShots.length === 0 ? 0.5 : 1 }}
          >
            <Download size={11} /> 匯出清單
          </button>
        </div>
        {evidenceShots.length > 0 && (
          <div style={{ marginTop: 6, maxHeight: 74, overflowY: 'auto', fontSize: 10, color: '#94a3b8', fontFamily: 'monospace' }}>
            {evidenceShots.slice(0, 4).map((s) => (
              <div key={s.id}>
                {s.id} [{s.tag}] {s.street} @ {s.hkTime} ({s.p95Ms}ms)
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const boxStyle: React.CSSProperties = {
  background: 'rgba(15, 23, 42, 0.72)',
  border: '1px solid rgba(255,255,255,0.09)',
  borderRadius: 10,
  padding: 9,
};

const statCell: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  borderRadius: 7,
  padding: '5px 6px',
  textAlign: 'center',
};

const statLabel: React.CSSProperties = {
  fontSize: 9.5,
  color: '#94a3b8',
};

const pillBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  padding: '3px 7px',
  borderRadius: 6,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.05)',
  color: '#cbd5e1',
  fontSize: 10,
  cursor: 'pointer',
};

const activePill: React.CSSProperties = {
  ...pillBtn,
  borderColor: 'rgba(91,232,169,0.55)',
  background: 'rgba(91,232,169,0.18)',
  color: '#6ee7b7',
};
