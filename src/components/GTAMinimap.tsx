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

  const { playerPosition, playerYaw, floorLayer, currentStreet, waypoint, openMap, settings } = useGameStore();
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

    // 1. Natural deep Victoria Harbour slate-blue (fills full rotated frame — zero white corners!)
    ctx.fillStyle = '#0c1d2e';
    ctx.fillRect(0, 0, width, height);

    // Strict inner clip margin prevents half-sliced markers along radar edge (Task A06)
    ctx.save();
    ctx.beginPath();
    ctx.rect(2, 2, width - 4, height - 4);
    ctx.clip();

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

    // 7. Task A05 & A06: Tiered Real Building Outlines (Podium/Mid/Tower) + Hero Landmark Plan Graphics
    const uprightHeroLabels: { x: number; z: number; text: string; color: string }[] = [];
    for (const b of CENTRAL_BUILDINGS) {
      if (b.pts.length < 3) continue;
      // Task A06: Fade buildings directly overhanging the player or when on elevated walkway
      const distToPlayer = Math.hypot(b.cx - px, b.cz - pz);
      const fadeAbove = floorLayer === 'bridge' && distToPlayer < 48 ? 0.52 : 1.0;

      const isHero = b.style === 'ifc' || b.style === 'boc' || b.style === 'hsbc' || b.style === 'jardine';
      const tier = b.h >= 180 ? 3 : b.h >= 90 ? 2 : b.h >= 35 ? 1 : 0;
      const shadowOff = Math.min(4.2, b.h * 0.018);

      ctx.save();
      ctx.globalAlpha = fadeAbove;

      // Soft tiered drop shadow
      ctx.beginPath();
      ctx.moveTo(b.pts[0][0] + shadowOff, b.pts[0][1] + shadowOff);
      for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i][0] + shadowOff, b.pts[i][1] + shadowOff);
      ctx.closePath();
      ctx.fillStyle = 'rgba(4, 7, 12, 0.42)';
      ctx.fill();

      // Tiered footprint fill (podium -> midrise -> tower -> supertall)
      ctx.beginPath();
      ctx.moveTo(b.pts[0][0], b.pts[0][1]);
      for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i][0], b.pts[i][1]);
      ctx.closePath();
      ctx.fillStyle =
        isHero
          ? '#32445c'
          : tier === 3
            ? '#303e52'
            : tier === 2
              ? '#283344'
              : tier === 1
                ? '#222b38'
                : '#1c232d';
      ctx.fill();
      ctx.strokeStyle = isHero
        ? 'rgba(245, 198, 122, 0.72)'
        : tier >= 2
          ? 'rgba(180, 198, 222, 0.28)'
          : 'rgba(120, 136, 158, 0.18)';
      ctx.lineWidth = (isHero ? 1.35 : 0.8) / scale;
      ctx.stroke();

      // Task A05: Bespoke hero landmark plan-view graphics (IFC twin crowns, BOC triangular prisms, Jardine portholes, HSBC trusses)
      if (b.style === 'ifc') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
        ctx.lineWidth = 1.1 / scale;
        ctx.beginPath();
        ctx.arc(b.cx, b.cz, b.h > 300 ? 15 : 11, 0, Math.PI * 2);
        ctx.stroke();
        uprightHeroLabels.push({ x: b.cx, z: b.cz, text: b.h > 300 ? 'IFC2' : 'IFC1', color: '#bae6fd' });
      } else if (b.style === 'boc' && b.pts.length >= 4) {
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.lineWidth = 1.1 / scale;
        ctx.beginPath();
        ctx.moveTo(b.pts[0][0], b.pts[0][1]);
        ctx.lineTo(b.pts[2][0], b.pts[2][1]);
        ctx.moveTo(b.pts[1][0], b.pts[1][1]);
        ctx.lineTo(b.pts[3][0], b.pts[3][1]);
        ctx.stroke();
        uprightHeroLabels.push({ x: b.cx, z: b.cz, text: 'BOC', color: '#f8fafc' });
      } else if (b.style === 'jardine') {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.75)';
        for (const dx of [-8, 0, 8]) {
          ctx.beginPath();
          ctx.arc(b.cx + dx, b.cz, 2.2 / scale, 0, Math.PI * 2);
          ctx.fill();
        }
        uprightHeroLabels.push({ x: b.cx, z: b.cz, text: 'JH', color: '#fde68a' });
      } else if (b.style === 'hsbc') {
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.8)';
        ctx.lineWidth = 1.2 / scale;
        ctx.beginPath();
        ctx.moveTo(b.cx - 18, b.cz - 6);
        ctx.lineTo(b.cx + 18, b.cz + 6);
        ctx.moveTo(b.cx - 18, b.cz + 6);
        ctx.lineTo(b.cx + 18, b.cz - 6);
        ctx.stroke();
        uprightHeroLabels.push({ x: b.cx, z: b.cz, text: 'HSBC', color: '#fca5a5' });
      }
      ctx.restore();
    }

    // Task A06: Elevated Man Kwong St Footbridge layer slice (highlighted cyan when on bridge!)
    ctx.save();
    ctx.strokeStyle = floorLayer === 'bridge' ? '#2dd4bf' : 'rgba(45, 212, 191, 0.32)';
    ctx.lineWidth = (floorLayer === 'bridge' ? 5.2 : 3.2) / scale;
    ctx.beginPath();
    ctx.moveTo(83, -410);
    ctx.lineTo(83, -516);
    ctx.stroke();
    ctx.restore();

    // 8. Real Hong Kong Observation Wheel Subtle Ring
    ctx.beginPath();
    ctx.arc(260.7, -361.6, 15, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 183, 98, 0.72)';
    ctx.lineWidth = 1.6 / scale;
    ctx.stroke();

    // 9. Real MTR Station Exits (clean small HK MTR crimson emblem; dimmed when on elevated bridge)
    for (const poi of CENTRAL_POIS) {
      if (poi.cat !== 'mtr') continue;
      ctx.beginPath();
      ctx.arc(poi.x, poi.z, 4.2 / scale, 0, Math.PI * 2);
      ctx.fillStyle = floorLayer === 'bridge' ? 'rgba(200, 30, 63, 0.45)' : '#c81e3f';
      ctx.fill();
    }

    // 10. Active GPS Waypoint Route (Task A07: real street-following A* polyline!)
    if (waypoint) {
      ctx.save();
      ctx.setLineDash([6 / scale, 4 / scale]);
      ctx.strokeStyle = settings.colorblindHints ? '#38bdf8' : '#f5c67a';
      ctx.lineWidth = 2.4 / scale;
      ctx.beginPath();
      if (waypoint.route && waypoint.route.length >= 2) {
        ctx.moveTo(waypoint.route[0][0], waypoint.route[0][1]);
        for (let i = 1; i < waypoint.route.length; i++) {
          ctx.lineTo(waypoint.route[i][0], waypoint.route[i][1]);
        }
      } else {
        ctx.moveTo(px, pz);
        ctx.lineTo(waypoint.x, waypoint.z);
      }
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(waypoint.x, waypoint.z, 6 / scale, 0, Math.PI * 2);
      ctx.fillStyle = settings.colorblindHints ? '#38bdf8' : '#f5c67a';
      ctx.fill();
    }

    // Task A05: Counter-rotated upright hero labels (always readable when radar rotates!)
    ctx.font = `700 ${8.5 / scale}px "Noto Sans TC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const lbl of uprightHeroLabels) {
      if (Math.hypot(lbl.x - px, lbl.z - pz) > (expanded ? 240 : 170)) continue;
      ctx.save();
      ctx.translate(lbl.x, lbl.z);
      if (rotateWithHeading) ctx.rotate(headingClockwise);
      ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
      ctx.fillRect(-16 / scale, -6 / scale, 32 / scale, 12 / scale);
      ctx.fillStyle = lbl.color;
      ctx.fillText(lbl.text, 0, 0.5 / scale);
      ctx.restore();
    }

    ctx.restore(); // Back to clipped screen space
    ctx.restore(); // Release inner clip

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
  }, [playerPosition, playerYaw, floorLayer, waypoint, width, height, rotateWithHeading, expanded, settings.colorblindHints]);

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
        <span style={{ fontSize: 10, color: floorLayer === 'bridge' ? '#2dd4bf' : '#d9a760', letterSpacing: '0.06em', flexShrink: 0 }}>
          {floorLayer === 'bridge' ? 'L2 連廊 · ' : ''}[M] MAP
        </span>
      </div>
    </div>
  );
};
