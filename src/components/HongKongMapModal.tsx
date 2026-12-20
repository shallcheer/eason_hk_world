import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Globe2,
  Layers,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { DISTRICTS, DistrictId } from '../data/worldData';
import {
  CENTRAL_BUILDINGS,
  CENTRAL_PARKS,
  CENTRAL_PIERS,
  CENTRAL_POIS,
  CENTRAL_ROADS,
  CENTRAL_TRAMS,
  RealBuilding,
  RealPOI,
} from '../data/realCentralGIS';
import { CENTRAL_CURATED_SPOTS, centralApproach, landPoly } from '../scene/centralWorld';
import { t, UI_TEXT } from '../i18n/translations';

interface MapSelection {
  x: number;
  z: number;
  title: string;
  subtitle: string;
  badge: string;
  yaw?: number;
}

function pointInPoly(x: number, z: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0];
    const zi = pts[i][1];
    const xj = pts[j][0];
    const zj = pts[j][1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export const HongKongMapModal: React.FC = () => {
  const {
    settings,
    mapTab,
    currentDistrict,
    playerPosition,
    playerYaw,
    waypoint,
    setModal,
    setMapTab,
    setWaypoint,
    teleportInDistrict,
  } = useGameStore();
  const lang = settings.language;

  // Interactive GTA Vector Canvas State (Zoom & Pan in real Central meters!)
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ cx: playerPosition[0], cz: playerPosition[2], zoom: 1.05 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef({ mx: 0, my: 0, cx: 0, cz: 0, moved: false });

  const [hovered, setHovered] = useState<{ bld?: RealBuilding; poi?: RealPOI; sx: number; sy: number } | null>(null);
  const [selection, setSelection] = useState<MapSelection | null>(null);
  const [otherView, setOtherView] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [layers, setLayers] = useState({
    buildingLabels: true,
    streetNames: true,
    shops: true,
    mtr: true,
    trams: true,
  });

  // Tab 2 state
  const [selectedDistrictId, setSelectedDistrictId] = useState<DistrictId>(currentDistrict);
  const selectedDistrict = DISTRICTS[selectedDistrictId];

  // Precompute deduplicated street labels for crisp GIS rendering
  const streetLabels = useMemo(() => {
    const seen = new Map<string, { x: number; z: number; ang: number; label: string; major: boolean }>();
    for (const r of CENTRAL_ROADS) {
      const label = lang === 'en' ? r.en || r.zh : r.zh || r.en;
      if (!label || r.pts.length < 2) continue;
      const major = r.hw === 'trunk' || r.hw === 'primary' || r.hw === 'secondary';
      if (seen.has(label) && !major) continue;
      const midIdx = Math.floor(r.pts.length / 2);
      const p0 = r.pts[Math.max(0, midIdx - 1)];
      const p1 = r.pts[Math.min(r.pts.length - 1, midIdx)];
      let ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      if (ang > Math.PI / 2) ang -= Math.PI;
      if (ang < -Math.PI / 2) ang += Math.PI;
      seen.set(label, { x: (p0[0] + p1[0]) * 0.5, z: (p0[1] + p1[1]) * 0.5, ang, label, major });
    }
    return Array.from(seen.values());
  }, [lang]);

  // Search results across ALL curated spots, parks/wheel, piers, 340 real buildings, 195 real POIs & street names!
  // Supports Traditional Chinese, Simplified Chinese & English keywords seamlessly.
  const searchResults = useMemo(() => {
    const norm = (s: string) =>
      s
        .toLowerCase()
        .replace(/汇丰/g, '滙豐')
        .replace(/匯豐/g, '滙豐')
        .replace(/中环/g, '中環')
        .replace(/兰桂坊/g, '蘭桂坊')
        .replace(/摩天轮/g, '摩天輪')
        .replace(/码头/g, '碼頭')
        .replace(/毕打/g, '畢打')
        .replace(/德辅/g, '德輔')
        .replace(/遮打/g, '遮打')
        .replace(/博物馆/g, '博物館');
    const q = norm(searchText.trim());
    if (!q) return [];
    const out: MapSelection[] = [];
    for (const spot of CENTRAL_CURATED_SPOTS) {
      if (norm(`${spot.name['zh-HK']} ${spot.name['zh-CN']} ${spot.name.en}`).includes(q)) {
        out.push({
          x: spot.x,
          z: spot.z,
          title: t(spot.name, lang),
          subtitle: t(spot.subtitle, lang),
          badge: 'LANDMARK', yaw: spot.yaw,
        });
      }
    }
    for (const park of CENTRAL_PARKS) {
      if (norm(`${park.zh} ${park.en}`).includes(q) && park.pts.length > 0) {
        const cx = park.pts.reduce((s, p) => s + p[0], 0) / park.pts.length;
        const cz = park.pts.reduce((s, p) => s + p[1], 0) / park.pts.length;
        out.push({
          x: Math.round(cx),
          z: Math.round(cz),
          title: lang === 'en' ? park.en || park.zh : park.zh || park.en,
          subtitle: park.en || 'Park / Plaza',
          badge: 'PARK',
        });
      }
    }
    for (const sl of streetLabels) {
      if (norm(sl.label).includes(q)) {
        out.push({
          x: sl.x,
          z: sl.z,
          title: sl.label,
          subtitle: 'Central Street',
          badge: 'STREET',
        });
      }
      if (out.length >= 12) break;
    }
    for (const b of CENTRAL_BUILDINGS) {
      if (!b.zh && !b.en) continue;
      if (`${b.zh} ${b.en}`.toLowerCase().includes(q)) {
        out.push({
          x: b.cx,
          z: b.cz,
          title: lang === 'en' ? b.en || b.zh : b.zh || b.en,
          subtitle: `${b.en && b.zh && b.en !== b.zh ? `${b.en} · ` : ''}${Math.round(b.h)}m`,
          badge: 'BUILDING',
        });
      }
      if (out.length >= 18) break;
    }
    for (const p of CENTRAL_POIS) {
      if (`${p.zh} ${p.en}`.toLowerCase().includes(q)) {
        out.push({
          x: p.x,
          z: p.z,
          title: lang === 'en' ? p.en || p.zh : p.zh || p.en,
          subtitle: p.en !== p.zh ? p.en : p.cat.toUpperCase(),
          badge: p.cat.toUpperCase(),
        });
      }
      if (out.length >= 24) break;
    }
    return out;
  }, [searchText, lang, streetLabels]);

  // Coordinate conversion between Screen Pixels & Real Central Meters
  const screenToWorld = (sx: number, sy: number, cw: number, ch: number) => ({
    x: view.cx + (sx - cw / 2) / view.zoom,
    z: view.cz + (sy - ch / 2) / view.zoom,
  });

  const [viewport, setViewport] = useState(0);
  useEffect(() => {
    if (!wrapRef.current || mapTab !== 'district') return;
    const observer = new ResizeObserver(() => setViewport(n => n + 1));
    observer.observe(wrapRef.current);
    return () => observer.disconnect();
  }, [mapTab]);

  const visiblePOIs = useMemo(() => CENTRAL_POIS.filter(p =>
    p.cat === 'mtr' ? layers.mtr && view.zoom >= 1.25 : layers.shops && view.zoom >= 2.1
  ), [layers, view.zoom]);

  // Render Real Interactive GIS Map on HTML5 Canvas
  useEffect(() => {
    if (mapTab !== 'district') return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const cw = wrap.clientWidth || 880;
    const ch = wrap.clientHeight || 660;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Natural Deep Victoria Harbour Slate-Blue (NO harsh gridlines!)
    ctx.fillStyle = '#0b1c2d';
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.scale(view.zoom, view.zoom);
    ctx.translate(-view.cx, -view.cz);

    // 2. Real HK Island Landmass Polygon along real Central Coastline
    if (landPoly.length > 2) {
      ctx.beginPath();
      ctx.moveTo(...landPoly[0]);
      for (const [cx, cz] of landPoly) ctx.lineTo(cx, cz);
      ctx.closePath();
      ctx.fillStyle = '#171d25';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 165, 195, 0.36)';
      ctx.lineWidth = 2.2 / view.zoom;
      ctx.stroke();
    }

    // Harbour Water Typography
    ctx.fillStyle = 'rgba(125, 185, 215, 0.32)';
    ctx.font = `600 ${17 / Math.sqrt(view.zoom)}px "Cormorant Garamond", serif`;
    ctx.textAlign = 'center';
    ctx.fillText('VICTORIA HARBOUR · 維多利亞港', 45, -645);

    // 3. Real Central Ferry Piers
    for (const pier of CENTRAL_PIERS) {
      if (pier.pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(pier.pts[0][0], pier.pts[0][1]);
      for (let i = 1; i < pier.pts.length; i++) ctx.lineTo(pier.pts[i][0], pier.pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = '#202935';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 165, 195, 0.38)';
      ctx.lineWidth = 1.1 / view.zoom;
      ctx.stroke();
    }

    // 4. Natural Soft Sage-Emerald Parks & Plazas
    for (const park of CENTRAL_PARKS) {
      if (park.pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(park.pts[0][0], park.pts[0][1]);
      for (let i = 1; i < park.pts.length; i++) ctx.lineTo(park.pts[i][0], park.pts[i][1]);
      ctx.closePath();
      ctx.fillStyle = '#1b352b';
      ctx.fill();
      ctx.strokeStyle = 'rgba(74, 180, 128, 0.25)';
      ctx.lineWidth = 1 / view.zoom;
      ctx.stroke();
    }

    // 5. Natural Dual-Layer Cased Smooth Roads (Curb casing -> Smooth asphalt fill)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of CENTRAL_ROADS) {
      if (r.pts.length < 2) continue;
      const isMajor = r.hw === 'trunk' || r.hw === 'primary' || r.hw === 'secondary';
      ctx.strokeStyle = '#0e1319';
      ctx.lineWidth = Math.max(2.0 / view.zoom, (isMajor ? r.w * 0.72 : r.w * 0.56) + 2.4 / view.zoom);
      ctx.beginPath();
      ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i < r.pts.length; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
      ctx.stroke();
    }
    for (const r of CENTRAL_ROADS) {
      if (r.pts.length < 2) continue;
      const isMajor = r.hw === 'trunk' || r.hw === 'primary' || r.hw === 'secondary';
      ctx.strokeStyle = isMajor ? '#394352' : '#262e39';
      ctx.lineWidth = Math.max(1.2 / view.zoom, isMajor ? r.w * 0.68 : r.w * 0.52);
      ctx.beginPath();
      ctx.moveTo(r.pts[0][0], r.pts[0][1]);
      for (let i = 1; i < r.pts.length; i++) ctx.lineTo(r.pts[i][0], r.pts[i][1]);
      ctx.stroke();
    }

    // 6. Real Tramway Layer
    if (layers.trams) {
      ctx.strokeStyle = 'rgba(217, 167, 96, 0.68)';
      ctx.lineWidth = 1.6 / view.zoom;
      for (const line of CENTRAL_TRAMS) {
        if (line.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(line[0][0], line[0][1]);
        for (let i = 1; i < line.length; i++) ctx.lineTo(line[i][0], line[i][1]);
        ctx.stroke();
      }
    }

    // 7. Natural 2.5D Extruded-Shadow Building Footprints
    for (const b of CENTRAL_BUILDINGS) {
      if (b.pts.length < 3) continue;
      const isHov = hovered?.bld?.id === b.id;
      const shadowOff = Math.min(6, b.h * 0.028);

      ctx.beginPath();
      ctx.moveTo(b.pts[0][0] + shadowOff, b.pts[0][1] + shadowOff);
      for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i][0] + shadowOff, b.pts[i][1] + shadowOff);
      ctx.closePath();
      ctx.fillStyle = 'rgba(5, 8, 13, 0.45)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(b.pts[0][0], b.pts[0][1]);
      for (let i = 1; i < b.pts.length; i++) ctx.lineTo(b.pts[i][0], b.pts[i][1]);
      ctx.closePath();

      if (isHov) {
        ctx.fillStyle = 'rgba(217, 167, 96, 0.42)';
        ctx.strokeStyle = '#f8d493';
        ctx.lineWidth = 2.0 / view.zoom;
      } else {
        const iconStyle = b.style === 'ifc' || b.style === 'jardine' || b.style === 'hsbc' || b.style === 'boc';
        ctx.fillStyle = iconStyle ? '#35455a' : b.h >= 110 ? '#2b3646' : '#212935';
        ctx.strokeStyle = iconStyle
          ? 'rgba(217, 167, 96, 0.45)'
          : b.h >= 110
            ? 'rgba(155, 178, 205, 0.25)'
            : 'rgba(120, 138, 160, 0.16)';
        ctx.lineWidth = 0.9 / view.zoom;
      }
      ctx.fill();
      ctx.stroke();
    }

    // Hong Kong Observation Wheel Icon on Map
    ctx.beginPath();
    ctx.arc(260.7, -361.6, 17, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(245, 183, 98, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#f5b762';
    ctx.lineWidth = 2.2 / view.zoom;
    ctx.stroke();

    // Reserve screen-space boxes in priority order, including rotated road names.
    const occupied: number[][] = [];
    const reserve = (x: number, z: number, width: number, height: number, angle = 0) => {
      const u = (x - view.cx) * view.zoom + cw / 2;
      const v = (z - view.cz) * view.zoom + ch / 2;
      const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
      const w = (width * cos + height * sin) / 2 + 3;
      const h = (width * sin + height * cos) / 2 + 2;
      if (u + w < 0 || u - w > cw || v + h < 0 || v - h > ch) return false;
      if (occupied.some(([x0, y0, hw, hh]) => Math.abs(u - x0) < w + hw && Math.abs(v - y0) < h + hh)) return false;
      occupied.push([u, v, w, h]);
      return true;
    };
    reserve(playerPosition[0], playerPosition[2], 26, 28);
    const poiLabel = (poi: RealPOI, offset: number) => {
      const name = (lang === 'en' ? poi.en || poi.zh : poi.zh || poi.en).slice(0, 18);
      const width = ctx.measureText(name).width * view.zoom;
      if (reserve(poi.x + (offset + width / 2) / view.zoom, poi.z, width, 12))
        ctx.fillText(name, poi.x + offset / view.zoom, poi.z);
    };
    // 10. Authentic Hong Kong MTR Main Station Hubs + Real Exits & Progressive Street Shops (ZERO noisy dots!)
    if (layers.mtr) {
      // Main MTR Station Hub Pills at their REAL Hong Kong coordinates
      const hubs = [
        { x: -138, z: 32, zh: '港鐵 中環站', en: 'MTR Central' },
        { x: -82, z: -268, zh: '港鐵 香港站', en: 'MTR Hong Kong' },
      ];
      for (const hub of hubs) {
        if (!reserve(hub.x, hub.z, 90, 24)) {
          const offset = [35, -35, 65, -65].find(d => reserve(hub.x, hub.z + d / view.zoom, 90, 24));
          if (!offset) continue;
          ctx.beginPath();
          ctx.moveTo(hub.x, hub.z);
          hub.z += offset / view.zoom;
          ctx.lineTo(hub.x, hub.z);
          ctx.lineWidth = 1.4 / view.zoom;
          ctx.strokeStyle = '#ef6479';
          ctx.stroke();
        }
        const pw = 88 / view.zoom;
        const ph = 22 / view.zoom;
        ctx.fillStyle = '#b91c3c';
        ctx.beginPath();
        ctx.roundRect(hub.x - pw / 2, hub.z - ph / 2, pw, ph, 6 / view.zoom);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.2 / view.zoom;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${10.5 / view.zoom}px "Noto Sans TC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lang === 'en' ? hub.en : hub.zh, hub.x, hub.z + 0.5 / view.zoom);
      }

    }
    // 8. Real Street Names Layer
    if (layers.streetNames) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const sl of streetLabels) {
        if (!sl.major && view.zoom < 1.55) continue;
        ctx.save();
        ctx.translate(sl.x, sl.z);
        ctx.rotate(sl.ang);
        const fSize = (sl.major ? 11.5 : 9.5) / view.zoom;
        ctx.font = `600 ${fSize}px "Noto Sans TC", sans-serif`;
        ctx.fillStyle = sl.major ? 'rgba(244, 239, 230, 0.78)' : 'rgba(200, 212, 228, 0.56)';
        if (reserve(sl.x, sl.z, ctx.measureText(sl.label).width * view.zoom, 13, sl.ang)) ctx.fillText(sl.label, 0, 0);
        ctx.restore();
      }
    }

    // 9. Major Building Labels Layer
    if (layers.buildingLabels) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const b of CENTRAL_BUILDINGS) {
        const label = lang === 'en' ? b.en || b.zh : b.zh || b.en;
        if (!label) continue;
        const isMajorIcon = b.h >= 130 || b.style === 'ifc' || b.style === 'hsbc' || b.style === 'jardine';
        if (!isMajorIcon && view.zoom < 1.75) continue;
        const fSize = (isMajorIcon ? 11 : 9.5) / view.zoom;
        ctx.font = `${isMajorIcon ? 600 : 400} ${fSize}px "Noto Serif TC", serif`;
        ctx.fillStyle = isMajorIcon ? '#f9e5be' : 'rgba(226, 232, 240, 0.72)';
        const text = label.length > 18 ? label.slice(0, 17) + '…' : label;
        if (reserve(b.cx, b.cz, ctx.measureText(text).width * view.zoom, 14)) ctx.fillText(text, b.cx, b.cz);
      }
    }

    if (layers.mtr) {
      // Individual Real MTR Exits shown cleanly when zoomed in (>= 1.25x)
      if (view.zoom >= 1.25) {
        for (const poi of visiblePOIs) {
          if (poi.cat !== 'mtr') continue;
          const r = 6 / view.zoom;
          ctx.beginPath();
          ctx.arc(poi.x, poi.z, r, 0, Math.PI * 2);
          ctx.fillStyle = '#d11d43';
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 ${7.5 / view.zoom}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('M', poi.x, poi.z + 0.5 / view.zoom);
          if (view.zoom >= 2.0) {
            ctx.fillStyle = '#fecdd3';
            ctx.font = `500 ${8.5 / view.zoom}px "Noto Sans TC", sans-serif`;
            ctx.textAlign = 'left';
            poiLabel(poi, 9);
          }
        }
      }
    }

    // Real Shops / Dining appear progressively only at street-level zoom (>= 2.1x) so overview stays crystal clean!
    if (layers.shops && view.zoom >= 2.1) {
      for (const poi of visiblePOIs) {
        if (poi.cat === 'mtr') continue;
        const r = 3.8 / view.zoom;
        ctx.beginPath();
        ctx.arc(poi.x, poi.z, r, 0, Math.PI * 2);
        ctx.fillStyle =
          poi.cat === 'dining'
            ? '#f59e0b'
            : poi.cat === 'bank'
              ? '#10b981'
              : poi.cat === 'landmark'
                ? '#d9a760'
                : '#38bdf8';
        ctx.fill();
        ctx.fillStyle = 'rgba(244, 239, 230, 0.88)';
        ctx.font = `500 ${8.8 / view.zoom}px "Noto Sans TC", sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        poiLabel(poi, 7);
      }
    }

    // 11. Active Waypoint Line & Selection Pin
    if (waypoint) {
      ctx.save();
      ctx.setLineDash([8 / view.zoom, 6 / view.zoom]);
      ctx.strokeStyle = '#f8d493';
      ctx.lineWidth = 2.6 / view.zoom;
      ctx.beginPath();
      ctx.moveTo(playerPosition[0], playerPosition[2]);
      ctx.lineTo(waypoint.x, waypoint.z);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(waypoint.x, waypoint.z, 8 / view.zoom, 0, Math.PI * 2);
      ctx.fillStyle = '#f5c67a';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 / view.zoom;
      ctx.stroke();
    }

    if (selection) {
      ctx.beginPath();
      ctx.arc(selection.x, selection.z, 12 / view.zoom, 0, Math.PI * 2);
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.2 / view.zoom;
      ctx.stroke();
    }

    // 12. Live Player Marker + Vision Cone
    const headingCw = Math.atan2(-Math.sin(playerYaw), Math.cos(playerYaw));
    ctx.save();
    ctx.translate(playerPosition[0], playerPosition[2]);
    ctx.rotate(headingCw);
    ctx.fillStyle = 'rgba(245, 198, 122, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 52 / view.zoom, -Math.PI * 0.7, -Math.PI * 0.3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8d493';
    ctx.strokeStyle = '#070b12';
    ctx.lineWidth = 1.8 / view.zoom;
    ctx.beginPath();
    ctx.moveTo(0, -10 / view.zoom);
    ctx.lineTo(7 / view.zoom, 7 / view.zoom);
    ctx.lineTo(0, 3.5 / view.zoom);
    ctx.lineTo(-7 / view.zoom, 7 / view.zoom);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }, [mapTab, view, hovered?.bld?.id, selection, layers, playerPosition, playerYaw, waypoint, streetLabels, lang, viewport, visiblePOIs]);

  // Mouse handlers for Zoom, Pan, Hover Hit-Test & Click Pin
  // The world coordinate under the cursor stays fixed during wheel zoom.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || mapTab !== 'district') return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = wrap.getBoundingClientRect();
      const dx = e.clientX - rect.left - rect.width / 2;
      const dz = e.clientY - rect.top - rect.height / 2;
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.height : 1);
      setHovered(null);
      setView(v => {
        const zoom = Math.max(0.55, Math.min(5.5, v.zoom * Math.exp(-delta * 0.002)));
        const shift = 1 / v.zoom - 1 / zoom;
        return { cx: v.cx + dx * shift, cz: v.cz + dz * shift, zoom };
      });
    };
    wrap.addEventListener('wheel', wheel, { passive: false });
    return () => wrap.removeEventListener('wheel', wheel);
  }, [mapTab]);

  const hitTest = (x: number, z: number) => {
    let poi: RealPOI | undefined;
    let nearest = 9 / view.zoom;
    for (const p of visiblePOIs) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < nearest) { poi = p; nearest = d; }
    }
    return { poi, bld: poi ? undefined : CENTRAL_BUILDINGS.find(b => pointInPoly(x, z, b.pts)) };
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setHovered(null);
    setDragging(true);
    dragStartRef.current = {
      mx: e.clientX,
      my: e.clientY,
      cx: view.cx,
      cz: view.cz,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    if (dragging) {
      const dx = e.clientX - dragStartRef.current.mx;
      const dy = e.clientY - dragStartRef.current.my;
      if (Math.hypot(dx, dy) > 4) dragStartRef.current.moved = true;
      setView((v) => ({
        ...v,
        cx: dragStartRef.current.cx - dx / v.zoom,
        cz: dragStartRef.current.cz - dy / v.zoom,
      }));
      return;
    }

    const { x, z } = screenToWorld(sx, sy, rect.width, rect.height);
    const hit = hitTest(x, z);
    setHovered(hit.poi || hit.bld ? { ...hit, sx, sy } : null);
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    setDragging(false);
    if (!dragging || e.button !== 0 || dragStartRef.current.moved) return;
    const wrap = wrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const { x, z } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);

    const hit = hitTest(x, z);
    if (hit.poi) {
      const p = hit.poi;
      setSelection({
        x: p.x,
        z: p.z,
        title: lang === 'en' ? p.en || p.zh : p.zh || p.en,
        subtitle: p.en !== p.zh ? p.en : p.cat.toUpperCase(),
        badge: p.cat.toUpperCase(),
      });
    } else if (hit.bld) {
      const b = hit.bld;
      setSelection({
        x: b.cx,
        z: b.cz,
        title: (lang === 'en' ? b.en || b.zh : b.zh || b.en) || (lang === 'en' ? 'Central Building' : '中環建築'),
        subtitle: `${Math.round(b.h)}m · ${Math.round(b.area)}m²`,
        badge: 'BUILDING',
      });
    } else {
      setSelection({
        x: Math.round(x * 10) / 10,
        z: Math.round(z * 10) / 10,
        title: lang === 'en' ? 'Custom Street Pin' : '自選中環街道座標',
        subtitle: `X ${Math.round(x)}m · Z ${Math.round(z)}m`,
        badge: 'STREET PIN',
      });
    }
  };

  const jumpToSelection = (sel: MapSelection) => {
    const { x: tx, z: tz } = centralApproach(sel.x, sel.z);
    teleportInDistrict([tx, 0, tz], sel.yaw ?? playerYaw, `${t(UI_TEXT.hud.teleported, lang)} · ${sel.title}`);
  };

  const pinSelectionAsGPS = (sel: MapSelection) => {
    setWaypoint({ ...centralApproach(sel.x, sel.z), label: sel.title });
  };

  const scaleMeters = view.zoom < 1.2 ? 100 : view.zoom < 2.5 ? 50 : 20;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(3, 6, 12, 0.9)',
        backdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
      onClick={() => setModal('none')}
    >
      <div
        className="hk-glass-strong"
        style={{
          width: 'min(1380px, 98vw)',
          height: 'min(840px, 94vh)',
          borderRadius: 14,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '1px solid rgba(217, 167, 96, 0.36)',
          boxShadow: '0 30px 90px rgba(0, 0, 0, 0.8)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* TOP HEADER */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '13px 20px',
            borderBottom: '1px solid rgba(244, 239, 230, 0.1)',
            background: 'linear-gradient(90deg, rgba(14,24,38,0.9), rgba(8,13,22,0.9))',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div
              style={{
                display: 'flex',
                padding: 3,
                borderRadius: 9,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(244,239,230,0.12)',
                gap: 4,
              }}
            >
              <button
                onClick={() => setMapTab('district')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '7px 15px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontFamily: 'var(--font-serif)',
                  letterSpacing: '0.08em',
                  background:
                    mapTab === 'district'
                      ? 'linear-gradient(135deg, rgba(217,167,96,0.34), rgba(45,212,191,0.18))'
                      : 'transparent',
                  color: mapTab === 'district' ? '#f9e5be' : 'rgba(244,239,230,0.58)',
                }}
              >
                <Compass size={15} />
                <span>{t(UI_TEXT.map.tabDistrict, lang)}</span>
              </button>
              <button
                onClick={() => setMapTab('hongkong')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '7px 15px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontFamily: 'var(--font-serif)',
                  letterSpacing: '0.08em',
                  background:
                    mapTab === 'hongkong'
                      ? 'linear-gradient(135deg, rgba(217,167,96,0.34), rgba(224,79,95,0.2))'
                      : 'transparent',
                  color: mapTab === 'hongkong' ? '#f9e5be' : 'rgba(244,239,230,0.58)',
                }}
              >
                <Globe2 size={15} />
                <span>{t(UI_TEXT.map.tabHongKong, lang)}</span>
              </button>
            </div>
            <span style={{ fontSize: 11.5, color: 'rgba(244,239,230,0.56)' }}>
              {mapTab === 'district'
                ? '滾輪縮放 · 拖曳平移 · 懸停查看真實建築與商舖 · 點擊設 GPS 導航或瞬移'
                : t(UI_TEXT.map.subtitle, lang)}
            </span>
          </div>

          <button
            onClick={() => setModal('none')}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.14)',
              color: '#f4efe6',
              borderRadius: 8,
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* ======================== TAB 1: REAL INTERACTIVE GTA VECTOR GIS MAP ======================== */}
        {mapTab === 'district' ? (
          <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
            {/* Interactive Canvas Viewport */}
            <div
              ref={wrapRef}
              style={{
                flex: 1,
                position: 'relative',
                overflow: 'hidden',
                cursor: dragging ? 'grabbing' : 'crosshair',
              }}
            >
              <canvas ref={canvasRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={() => {
                setDragging(false);
                setHovered(null);
              }}
              style={{ width: '100%', height: '100%', display: 'block' }} />

              <div style={{ position: 'absolute', right: 16, bottom: 16, textAlign: 'right',
                fontSize: 11, color: '#cbd5df', background: 'rgba(6,12,20,.8)', padding: '7px 10px', borderRadius: 6 }}>
                <div style={{ width: scaleMeters * view.zoom, border: '1px solid currentColor',
                  borderTop: 0, margin: '0 0 5px auto', textAlign: 'center' }}>{scaleMeters} m</div>
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
                  style={{ color: 'inherit' }}>© OpenStreetMap contributors</a>
                <br />
                <a href="https://www.landsd.gov.hk/en/spatial-data/open-data/kf_dtm.html"
                  target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>
                  地形 © 香港特別行政區政府地政總署
                </a>
              </div>

              {/* Active Selection Card */}
              {selection && (
                <div
                  style={{
                    position: 'absolute', top: 16, left: 16, width: 'min(290px, 74%)',
                    boxSizing: 'border-box', cursor: 'default',
                    padding: '13px 14px',
                    borderRadius: 10,
                    background: 'rgba(12, 22, 30, 0.96)',
                    border: '1px solid rgba(217, 167, 96, 0.45)',
                  }}
                >
                  <div style={{ fontSize: 10, letterSpacing: '0.16em', color: '#f5c67a', marginBottom: 4 }}>
                    <button type="button" aria-label="Close" onClick={()=>setSelection(null)}
                      style={{float:'right',background:'transparent',color:'inherit',cursor:'pointer',border:0}}>
                      <X size={14}/>
                    </button>
                    {selection.badge} · {Math.round(Math.hypot(selection.x - playerPosition[0], selection.z - playerPosition[2]))}M
                  </div>
                  <div style={{ fontFamily: 'var(--font-serif)', fontSize: 16, fontWeight: 600 }}>
                    {selection.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'rgba(244,239,230,0.65)', margin: '4px 0 11px' }}>
                    {selection.subtitle}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                    <button
                      onClick={() => pinSelectionAsGPS(selection)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 7,
                        border: '1px solid rgba(45, 212, 191, 0.5)',
                        background: 'rgba(45, 212, 191, 0.16)',
                        color: '#88f5e5',
                        fontSize: 12,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      <Navigation size={12} />
                      <span>設為 GPS 點</span>
                    </button>
                    <button
                      onClick={() => jumpToSelection(selection)}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 7,
                        border: '1px solid rgba(217, 167, 96, 0.58)',
                        background: 'rgba(217, 167, 96, 0.25)',
                        color: '#fff1d6',
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      瞬移至此處
                    </button>
                  </div>
                </div>
              )}

              {/* Floating Hover Tooltip */}
              {hovered && !dragging && (
                <div
                  className="hk-glass-strong"
                  style={{
                    position: 'absolute',
                    left: Math.min(hovered.sx + 14, (wrapRef.current?.clientWidth || 800) - 240),
                    top: Math.max(12, hovered.sy - 48),
                    padding: '7px 11px',
                    borderRadius: 8,
                    border: '1px solid rgba(217, 167, 96, 0.48)',
                    pointerEvents: 'none',
                    zIndex: 10,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontFamily: 'var(--font-serif)', color: '#f9e5be' }}>
                    {hovered.poi
                      ? lang === 'en'
                        ? hovered.poi.en || hovered.poi.zh
                        : hovered.poi.zh
                      : (lang === 'en' ? hovered.bld?.en || hovered.bld?.zh : hovered.bld?.zh || hovered.bld?.en) ||
                        '中環建築'}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'rgba(244,239,230,0.62)', marginTop: 2 }}>
                    {hovered.poi
                      ? hovered.poi.cat.toUpperCase()
                      : `${Math.round(hovered.bld?.h || 0)}m · ${Math.round(hovered.bld?.area || 0)}m²`}
                  </div>
                </div>
              )}

              {/* Top-Right Zoom & Re-Center Controls */}
              <div
                style={{
                  position: 'absolute',
                  top: 16,
                  right: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <button
                  onClick={() => setView((v) => ({ ...v, zoom: Math.min(5.5, v.zoom * 1.32) }))}
                  className="hk-glass-strong"
                  style={mapCtrlBtnStyle}
                  title="Zoom In"
                >
                  <Plus size={15} />
                </button>
                <button
                  onClick={() => setView((v) => ({ ...v, zoom: Math.max(0.55, v.zoom * 0.76) }))}
                  className="hk-glass-strong"
                  style={mapCtrlBtnStyle}
                  title="Zoom Out"
                >
                  <Minus size={15} />
                </button>
                <button
                  onClick={() => setView({ cx: playerPosition[0], cz: playerPosition[2], zoom: 1.35 })}
                  className="hk-glass-strong"
                  style={mapCtrlBtnStyle}
                  title="Center on Player"
                >
                  <Crosshair size={15} />
                </button>
              </div>

              {/* Bottom-Left Interactive Layer Toggle Bar */}
              <div
                className="hk-glass-strong"
                style={{
                  position: 'absolute',
                  left: 16,
                  bottom: 16,
                  padding: '6px 10px',
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Layers size={13} color="#d9a760" />
                {(
                  [
                    ['buildingLabels', '樓宇名稱'],
                    ['streetNames', '街道名稱'],
                    ['shops', '沿街商舖'],
                    ['mtr', '港鐵出口'],
                    ['trams', '叮叮車軌'],
                  ] as const
                ).map(([key, label]) => {
                  const on = layers[key];
                  return (
                    <button
                      key={key}
                      onClick={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
                      style={{
                        border: on
                          ? '1px solid rgba(217,167,96,0.52)'
                          : '1px solid rgba(244,239,230,0.12)',
                        background: on ? 'rgba(217,167,96,0.2)' : 'transparent',
                        color: on ? '#f8d493' : 'rgba(244,239,230,0.52)',
                        borderRadius: 6,
                        padding: '4px 9px',
                        fontSize: 11,
                        cursor: 'pointer',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
                <span style={{ fontSize: 10.5, color: 'rgba(244,239,230,0.45)', marginLeft: 4 }}>
                  {view.zoom.toFixed(1)}×
                </span>
              </div>
            </div>

            {/* Right: GTA Tactical Search, Selected Pin Actions & Curated Real Central Spots */}
            <div
              style={{
                width: 344,
                borderLeft: '1px solid rgba(244,239,230,0.1)',
                padding: '16px 18px',
                display: 'flex',
                flexDirection: 'column',
                background: 'rgba(6, 10, 18, 0.8)',
                overflowY: 'auto',
                gap: 14,
              }}
            >
              {/* Live Search Box across 340 real buildings + 195 real shops */}
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  style={{
                    position: 'absolute',
                    left: 11,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'rgba(244,239,230,0.48)',
                  }}
                />
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setModal('none');
                    } else if (e.key === 'Enter' && searchResults.length > 0) {
                      const top = searchResults[0];
                      setSelection(top);
                      setView((v) => ({ ...v, cx: top.x, cz: top.z, zoom: Math.max(v.zoom, 2.2) }));
                    }
                  }}
                  placeholder={
                    lang === 'en'
                      ? 'Search Central buildings / streets (IFC, HSBC, Pier 7...)'
                      : '搜尋真實樓宇 / 商舖（如 IFC、滙豐、蘭桂坊、天星碼頭）'
                  }
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '9px 12px 9px 32px',
                    borderRadius: 8,
                    border: '1px solid rgba(244,239,230,0.16)',
                    background: 'rgba(255,255,255,0.05)',
                    color: '#f4efe6',
                    fontSize: 12,
                    outline: 'none',
                  }}
                />
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 210, overflowY: 'auto' }}>
                  {searchResults.map((res, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSelection(res);
                        setView((v) => ({ ...v, cx: res.x, cz: res.z, zoom: Math.max(v.zoom, 2.2) }));
                      }}
                      onDoubleClick={() => jumpToSelection(res)}
                      style={{
                        textAlign: 'left',
                        padding: '7px 10px',
                        borderRadius: 7,
                        border: '1px solid rgba(244,239,230,0.1)',
                        background: 'rgba(255,255,255,0.04)',
                        color: '#f4efe6',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12,
                      }}
                    >
                      <span>{res.title}</span>
                      <span style={{ fontSize: 10, color: '#d9a760' }}>{res.badge}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Curated Iconic Real Central Spots */}
              <div>
                <div style={{ fontSize: 10.5, letterSpacing: '0.18em', color: 'rgba(244,239,230,0.48)', marginBottom: 8 }}>
                  {lang==='en' ? 'Double-click to visit' : lang==='zh-HK' ? '中環機位 · 雙擊瞬移' : '中环机位 · 双击瞬移'}
                  <button type="button" onClick={()=>{setSelection(null);setOtherView(v=>!v)}}
                    style={{ marginLeft:10, padding:'4px 8px', color:'#ebd2a0', background:'#26343a', border:'1px solid #53606a',borderRadius:6,cursor:'pointer' }}>
                    {lang==='en' ? (otherView?'Main angles':'Other angles') : otherView?(lang==='zh-HK'?'主視角':'主视角'):'另一角度'}
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {CENTRAL_CURATED_SPOTS.map(s => otherView && s.alternate ? {...s,...s.alternate} : s).map((spot) => (
                    <button
                      key={spot.id}
                      onClick={() => {
                        setSelection({
                          x: spot.x,
                          z: spot.z,
                          title: t(spot.name, lang),
                          subtitle: t(spot.subtitle, lang),
                          badge: 'CENTRAL SPOT', yaw: spot.yaw,
                        });
                        setView({ cx: spot.x, cz: spot.z, zoom: 1.85 });
                      }}
                      onDoubleClick={() =>
                        teleportInDistrict(
                          [spot.x, 0, spot.z],
                          spot.yaw,
                          `${t(UI_TEXT.hud.teleported, lang)} · ${t(spot.name, lang)}`
                        )
                      }
                      style={{
                        textAlign: 'left',
                        padding: '8px 11px',
                        borderRadius: 8,
                        border: '1px solid rgba(244,239,230,0.09)',
                        background: 'rgba(255,255,255,0.025)',
                        color: '#f4efe6',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontFamily: 'var(--font-serif)' }}>
                        <MapPin size={12} color={spot.color} />
                        <span>{t(spot.name, lang)}</span>
                      </div>
                      <div style={{ fontSize: 10.5, color: 'rgba(244,239,230,0.52)', paddingLeft: 19 }}>
                        {t(spot.subtitle, lang)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ======================== TAB 2: HONEST HONG KONG REGIONAL PLAN ======================== */
          <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
            <div
              style={{
                flex: 1,
                position: 'relative',
                background: 'radial-gradient(ellipse at 52% 48%, #0e2438 0%, #071220 55%, #040912 100%)',
                overflow: 'hidden',
              }}
            >
              <svg viewBox="0 0 1000 620" style={{ width: '100%', height: '100%', display: 'block' }}>
                <path
                  d="M 275 45 L 745 45 L 772 125 L 732 215 L 675 262 L 620 278 L 575 304 L 515 300 L 478 268 L 435 235 L 365 202 L 298 168 Z"
                  fill="#141e2b"
                  stroke="rgba(217, 167, 96, 0.25)"
                  strokeWidth="1.4"
                />
                <text x="490" y="112" textAnchor="middle" fill="rgba(244,239,230,0.22)" fontSize="13" letterSpacing="8">
                  九龍半島 · KOWLOON
                </text>
                <path
                  d="M 358 386 C 392 345, 455 338, 522 342 C 580 345, 635 335, 692 356 C 728 370, 748 415, 725 464 C 698 518, 638 548, 572 536 C 512 526, 466 544, 415 516 C 365 488, 340 426, 358 386 Z"
                  fill="#172330"
                  stroke="rgba(217, 167, 96, 0.34)"
                  strokeWidth="1.6"
                />
                <text x="568" y="495" textAnchor="middle" fill="rgba(244,239,230,0.22)" fontSize="12" letterSpacing="7">
                  香港島 · HONG KONG ISLAND
                </text>
                <path
                  d="M 48 418 C 82 372, 162 355, 224 388 C 254 404, 266 446, 232 478 C 186 520, 102 528, 56 492 C 32 472, 30 442, 48 418 Z"
                  fill="#121b26"
                  stroke="rgba(96, 165, 250, 0.24)"
                  strokeWidth="1.3"
                />
                <path d="M 102 325 L 188 320 L 196 355 L 106 362 Z" fill="#17273b" stroke="rgba(96, 165, 250, 0.55)" strokeWidth="1.4" />
                <text x="412" y="324" textAnchor="middle" fill="rgba(45, 212, 191, 0.36)" fontSize="11" letterSpacing="6">
                  維多利亞港 · VICTORIA HARBOUR
                </text>

                {(Object.keys(DISTRICTS) as DistrictId[]).map((id) => {
                  const d = DISTRICTS[id];
                  const isSel = id === selectedDistrictId;
                  return (
                    <g
                      key={id}
                      transform={`translate(${d.mapX}, ${d.mapY})`}
                      onClick={() => setSelectedDistrictId(id)}
                      style={{ cursor: 'pointer' }}
                    >
                      {(isSel || d.isFull3D) && (
                        <circle
                          r={isSel ? 22 : 16}
                          fill="none"
                          stroke={d.accentColor}
                          strokeWidth={isSel ? 1.8 : 1.1}
                          opacity={isSel ? 0.9 : 0.45}
                        />
                      )}
                      <circle
                        r={d.isFull3D ? 10 : 7}
                        fill={d.isFull3D ? d.accentColor : '#0b1320'}
                        stroke={d.accentColor}
                        strokeWidth="2.2"
                      />
                      <text
                        x={id === 'central' || id === 'victoria_peak' ? -16 : id === 'airport' || id === 'tokyo_fuji' ? 0 : 16}
                        y={id === 'airport' ? -20 : id === 'tokyo_fuji' ? 28 : id === 'tst_hunghom' ? -6 : id === 'victoria_peak' ? 6 : 4}
                        textAnchor={id === 'airport' || id === 'tokyo_fuji' ? 'middle' : id === 'central' || id === 'victoria_peak' ? 'end' : 'start'}
                        fill={d.isFull3D ? '#ffffff' : 'rgba(244,239,230,0.6)'}
                        fontSize={d.isFull3D ? 13 : 11}
                        fontWeight={d.isFull3D ? 600 : 400}
                        fontFamily="var(--font-serif)"
                      >
                        {d.number} · {t(d.name, lang)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div
              style={{
                width: 344,
                borderLeft: '1px solid rgba(244,239,230,0.1)',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                background: 'rgba(6, 10, 18, 0.78)',
              }}
            >
              <div>
                <div style={{ fontSize: 11, letterSpacing: '0.2em', color: selectedDistrict.accentColor, marginBottom: 6 }}>
                  DISTRICT {selectedDistrict.number}
                </div>
                <h2 className="font-serif-hk" style={{ fontSize: 22, fontWeight: 500, margin: '0 0 6px' }}>
                  {t(selectedDistrict.name, lang)}
                </h2>
                <div style={{ fontSize: 12, color: '#9da6b5', marginBottom: 14 }}>{t(selectedDistrict.regionTag, lang)}</div>
                <p style={{ fontSize: 12.5, lineHeight: 1.7, color: 'rgba(244,239,230,0.82)' }}>
                  {t(selectedDistrict.description, lang)}
                </p>
              </div>

              {selectedDistrict.isFull3D ? (
                <button
                  onClick={() => setMapTab('district')}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: 8,
                    border: '1px solid rgba(217, 167, 96, 0.55)',
                    background: 'rgba(217, 167, 96, 0.22)',
                    color: '#fff1d6',
                    cursor: 'pointer',
                    fontSize: 13,
                    letterSpacing: '0.08em',
                  }}
                >
                  打開中環實景矢量地圖 →
                </button>
              ) : (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: 'rgba(148, 163, 184, 0.1)',
                    border: '1px solid rgba(148, 163, 184, 0.26)',
                    color: 'rgba(244, 239, 230, 0.66)',
                    fontSize: 12,
                    lineHeight: 1.55,
                  }}
                >
                  此片區為下一階段實景挖塊規劃。目前集中精雕「03 中環核心實景區（約 10 個足球場）」——不再做假切圖佔位，待中環完全達標後再逐區按同級實景開放。
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const mapCtrlBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 8,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: '#f4efe6',
  cursor: 'pointer',
};
