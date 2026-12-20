import React, { useEffect, useRef, useState } from 'react';
import { Compass, Maximize2, Minimize2, Navigation } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import {
  CENTRAL_BUILDINGS,
  CENTRAL_COASTLINES,
  CENTRAL_PARKS,
  CENTRAL_PIERS,
  CENTRAL_POIS,
  CENTRAL_ROADS,
  CENTRAL_TRAMS,
} from '../data/realCentralGIS';

/**
 * Natural Apple-Maps-Dark / GTA V style real GIS Canvas Minimap:
 * - Zero noisy dots or harsh grids
 * - Dual-layer cased smooth roads (curb casing + smooth road fill)
 * - Subtle 2.5D drop-shadow building footprints
 * - Real Central & Hong Kong MTR station badges + live real street bar
 */
export const GTAMinimap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [rotateWithHeading, setRotateWithHeading] = useState(true);

  const { playerPosition, playerYaw, currentStreet, waypoint, openMap, settings } = useGameStore();
  const lang = settings.language;

  const width = expanded ? 344 : 262;
  const height = expanded ? 224 : 168;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Natural deep Victoria Harbour slate-blue
    ctx.fillStyle = '#0c1d2e';
    ctx.fillRect(0, 0, width, height);

    const px = playerPosition[0];
    const pz = playerPosition[2];
    const scale = expanded ? 0.66 : 0.82;
    const headingClockwise = Math.atan2(-Math.sin(playerYaw), Math.cos(playerYaw));

    ctx.save();
    ctx.translate(width * 0.5, height * 0.54);
    if (rotateWithHeading) {
      ctx.rotate(-headingClockwise);
    }
    ctx.scale(scale, scale);
    ctx.translate(-px, -pz);

    // 2. Real Central HK Island Landmass
    const coastPts: [number, number][] = [];
    for (const seg of [CENTRAL_COASTLINES[3], CENTRAL_COASTLINES[2], CENTRAL_COASTLINES[1], CENTRAL_COASTLINES[0]].filter(Boolean)) {
      for (const pt of seg) coastPts.push(pt);
    }
    if (coastPts.length > 2) {
      ctx.beginPath();
      ctx.moveTo(1100, -180);
      ctx.lineTo(680, -210);
      for (const [cx, cz] of coastPts) ctx.lineTo(cx, cz);
      ctx.lineTo(-1000, -610);
      ctx.lineTo(-1000, 1100);
      ctx.lineTo(1100, 1100);
      ctx.closePath();
      ctx.fillStyle = '#171d25';
      ctx.fill();
      ctx.strokeStyle = 'rgba(100, 155, 185, 0.35)';
      ctx.lineWidth = 2.0 / scale;
      ctx.stroke();
    }

    // 3. Real Central Ferry Piers
    ctx.fillStyle = '#202833';
    for (const pier of CENTRAL_PIERS) {
      if (pier.pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(pier.pts[0][0], pier.pts[0][1]);
      for (let i = 1; i < pier.pts.length; i++) ctx.lineTo(pier.pts[i][0], pier.pts[i][1]);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Natural Soft Sage-Emerald Parks & Plazas
    ctx.fillStyle = '#1a332a';
    for (const park of CENTRAL_PARKS) {
      if (park.pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(park.pts[0][0], park.pts[0][1]);
      for (let i = 1; i < park.pts.length; i++) ctx.lineTo(park.pts[i][0], park.pts[i][1]);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Natural Dual-Layer Cased Smooth Roads (Casing pass -> Fill pass, ZERO white dots!)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Pass A: Subtle dark asphalt curb casing
    for (const r of CENTRAL_ROADS) {
      if (r.pts.length < 2) continue;
      const isMajor = r.hw === 'trunk' || r.hw === 'primary' || r.hw === 'secondary';
      ctx.strokeStyle = '#0f1319';
      ctx.lineWidth = Math.max(1.8 / scale, (isMajor ? r.w * 0.72 : r.w * 0.56) + 2.2 / scale);
      ctx.beginPath();
      ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i < r.pts.length; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
      ctx.stroke();
    }

    // Pass B: Smooth warm-slate road surface fill
    for (const r of CENTRAL_ROADS) {
      if (r.pts.length < 2) continue;
      const isMajor = r.hw === 'trunk' || r.hw === 'primary' || r.hw === 'secondary';
      ctx.strokeStyle = isMajor ? '#38414e' : '#262d37';
      ctx.lineWidth = Math.max(1.2 / scale, isMajor ? r.w * 0.68 : r.w * 0.52);
      ctx.beginPath();
      ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i < r.pts.length; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
      ctx.stroke();
    }

    // 6. Subtle Golden Tramway Line along Des Voeux Rd C
    ctx.strokeStyle = 'rgba(217, 167, 96, 0.58)';
    ctx.lineWidth = 1.2 / scale;
    for (const line of CENTRAL_TRAMS) {
      if (line.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(line[0][0], line[0][1]);
      for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0], line[i][1]);
      ctx.stroke();
    }

    // 7. Natural 2.5D Shaded Real Building Polygons (subtle drop-shadow + clean architectural mass)
    for (const b of CENTRAL_BUILDINGS) {
      if (b.pts.length < 3) continue;
      const tall = b.h >= 120;
      const shadowOff = Math.min(5, b.h * 0.025);

      // Soft drop shadow
      ctx.beginPath();
      ctx.moveTo(b.pts[0][0] + shadowOff, b.pts[0][1] + shadowOff);
      for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i][0] + shadowOff, b.pts[i][1] + shadowOff);
      ctx.closePath();
      ctx.fillStyle = 'rgba(4, 7, 12, 0.42)';
      ctx.fill();

      // Building roof mass
      ctx.beginPath();
      ctx.moveTo(b.pts[0][0], b.pts[0][1]);
      for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i][0], b.pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = tall ? '#2c3747' : '#212936';
      ctx.fill();
      ctx.strokeStyle = tall ? 'rgba(180, 198, 222, 0.24)' : 'rgba(120, 136, 158, 0.16)';
      ctx.lineWidth = 0.8 / scale;
      ctx.stroke();
    }

    // 8. Real Hong Kong Observation Wheel Subtle Ring
    ctx.beginPath();
    ctx.arc(260.7, -361.6, 15, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 183, 98, 0.72)';
    ctx.lineWidth = 1.6 / scale;
    ctx.stroke();

    // 9. Real MTR Station Exits (clean small HK MTR crimson emblem, NO white clutter dots)
    for (const poi of CENTRAL_POIS) {
      if (poi.cat !== 'mtr') continue;
      ctx.beginPath();
      ctx.arc(poi.x, poi.z, 4.2 / scale, 0, Math.PI * 2);
      ctx.fillStyle = '#c81e3f';
      ctx.fill();
    }

    // 10. Active GPS Waypoint Line
    if (waypoint) {
      ctx.save();
      ctx.setLineDash([6 / scale, 5 / scale]);
      ctx.strokeStyle = '#f5c67a';
      ctx.lineWidth = 2.2 / scale;
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.lineTo(waypoint.x, waypoint.z);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(waypoint.x, waypoint.z, 6 / scale, 0, Math.PI * 2);
      ctx.fillStyle = '#f5c67a';
      ctx.fill();
    }

    ctx.restore(); // Back to screen space

    // 11. Subtle Vignette Frame + Player Vision Cone & Chevron
    ctx.save();
    ctx.translate(width * 0.5, height * 0.54);
    if (!rotateWithHeading) {
      ctx.rotate(headingClockwise);
    }
    const coneGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    coneGrad.addColorStop(0, 'rgba(245, 198, 122, 0.36)');
    coneGrad.addColorStop(1, 'rgba(245, 198, 122, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 44, -Math.PI * 0.7, -Math.PI * 0.3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8d493';
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Floating North ("N") indicator on perimeter
    const northAngle = rotateWithHeading ? -headingClockwise - Math.PI / 2 : -Math.PI / 2;
    const nx = width * 0.5 + Math.cos(northAngle) * (width * 0.43);
    const ny = height * 0.5 + Math.sin(northAngle) * (height * 0.41);
    ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
    ctx.beginPath();
    ctx.arc(nx, ny, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217, 167, 96, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f8d493';
    ctx.font = '700 9.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny + 0.5);

    ctx.restore();
  }, [playerPosition, playerYaw, waypoint, width, height, rotateWithHeading, expanded]);

  const wpDist = waypoint
    ? Math.round(Math.hypot(waypoint.x - playerPosition[0], waypoint.z - playerPosition[2]))
    : null;

  return (
    <div
      className="hk-glass-strong"
      style={{
        width,
        borderRadius: 11,
        overflow: 'hidden',
        border: '1px solid rgba(217, 167, 96, 0.36)',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.62)',
        transition: 'width 0.22s ease',
      }}
    >
      <div style={{ position: 'relative', width, height }}>
        <canvas
          ref={canvasRef}
          onClick={() => openMap('district')}
          style={{ width, height, display: 'block', cursor: 'pointer' }}
        />

        <div style={{ position: 'absolute', top: 7, right: 7, display: 'flex', gap: 4 }}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setRotateWithHeading((v) => !v);
            }}
            title={rotateWithHeading ? '朝向跟隨（點擊切換正北鎖定）' : '正北鎖定（點擊切換朝向跟隨）'}
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              border: '1px solid rgba(244,239,230,0.16)',
              background: 'rgba(10, 14, 22, 0.8)',
              color: rotateWithHeading ? '#f5c67a' : 'rgba(244,239,230,0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <Compass size={12} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            title={expanded ? '收合小地圖' : '放大小地圖'}
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              border: '1px solid rgba(244,239,230,0.16)',
              background: 'rgba(10, 14, 22, 0.8)',
              color: 'rgba(244,239,230,0.82)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            {expanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>

        {waypoint && wpDist !== null && (
          <div
            style={{
              position: 'absolute',
              top: 7,
              left: 7,
              padding: '3px 8px',
              borderRadius: 6,
              background: 'rgba(10, 14, 22, 0.86)',
              border: '1px solid rgba(245, 198, 122, 0.45)',
              color: '#f8d493',
              fontSize: 10.5,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              pointerEvents: 'none',
            }}
          >
            <Navigation size={10} />
            <span>
              {waypoint.label} · {wpDist}m
            </span>
          </div>
        )}
      </div>

      <div
        onClick={() => openMap('district')}
        style={{
          padding: '6px 10px',
          borderTop: '1px solid rgba(244, 239, 230, 0.08)',
          background: 'rgba(9, 13, 20, 0.92)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          fontSize: 11,
        }}
      >
        <span
          style={{
            color: '#f4efe6',
            fontFamily: 'var(--font-serif)',
            letterSpacing: '0.06em',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: width - 78,
          }}
        >
          {currentStreet || (lang === 'en' ? 'Central Waterfront' : '中環海濱長廊')}
        </span>
        <span style={{ fontSize: 10, color: '#d9a760', letterSpacing: '0.08em', flexShrink: 0 }}>
          [M] MAP
        </span>
      </div>
    </div>
  );
};
