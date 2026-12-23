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
import { computeWalkingRoute } from '../scene/navigation';
import { t, UI_TEXT } from '../i18n/translations';
import { projectWgs84ToRegionalSvg, RegionalZoomMode } from '../data/geoDatum';
import {
  buildBuildingSearchCorpus,
  getReliableBuildingName,
  getUnnamedBuildingAuditInfo,
  matchesNormalizedQuery,
  normalizeHKText,
  UNNAMED_BUILDING_AUDIT_QUEUE,
} from '../data/buildingAliases';

// Simplified WGS84 regional landmass outlines (lon, lat) projected via unified geoDatum (Task A01 & A03)
const KOWLOON_PENINSULA_WGS84: [number, number][] = [
  [114.122, 22.365], [114.235, 22.365], [114.238, 22.305], [114.222, 22.295],
  [114.205, 22.306], [114.191, 22.302], [114.184, 22.299], [114.173, 22.293],
  [114.166, 22.295], [114.160, 22.302], [114.155, 22.313], [114.147, 22.322],
  [114.132, 22.334], [114.120, 22.345],
];
const HK_ISLAND_WGS84: [number, number][] = [
  [114.118, 22.282], [114.135, 22.288], [114.156, 22.287], [114.172, 22.283],
  [114.187, 22.284], [114.202, 22.292], [114.224, 22.288], [114.242, 22.275],
  [114.252, 22.250], [114.235, 22.222], [114.208, 22.212], [114.186, 22.222],
  [114.160, 22.238], [114.135, 22.248], [114.122, 22.266],
];
const LANTAU_NORTH_WGS84: [number, number][] = [
  [113.845, 22.262], [113.885, 22.288], [113.940, 22.293], [113.998, 22.312],
  [114.045, 22.336], [114.055, 22.308], [114.028, 22.278], [113.995, 22.256],
  [113.930, 22.225], [113.860, 22.216],
];
const CHEK_LAP_KOK_WGS84: [number, number][] = [
  [113.888, 22.305], [113.922, 22.322], [113.944, 22.317], [113.940, 22.298],
  [113.902, 22.295],
];

// Task A02: Shared WGS84-projected HK major highways, MTR/Airport Express lines & mountain contours
const HK_MAJOR_ROADS_WGS84: [number, number][][] = [
  // Connaught Rd / Gloucester Rd / Island Eastern Corridor
  [[114.132, 22.286], [114.158, 22.285], [114.175, 22.280], [114.189, 22.283], [114.212, 22.290], [114.236, 22.278]],
  // Nathan Road spine (TST -> Mong Kok)
  [[114.172, 22.296], [114.171, 22.308], [114.169, 22.320], [114.167, 22.334]],
  // North Lantau Highway (Airport -> Tsing Yi -> Kowloon)
  [[113.922, 22.308], [113.965, 22.300], [114.025, 22.322], [114.075, 22.345], [114.115, 22.352]],
];

const HK_RAIL_LINES_WGS84: { color: string; pts: [number, number][] }[] = [
  // Island Line (Blue)
  { color: '#3b82f6', pts: [[114.128, 22.281], [114.158, 22.282], [114.165, 22.279], [114.185, 22.280], [114.205, 22.289], [114.228, 22.284]] },
  // Tsuen Wan Line (Crimson)
  { color: '#e11d48', pts: [[114.158, 22.282], [114.165, 22.279], [114.172, 22.297], [114.170, 22.313], [114.169, 22.319], [114.156, 22.336]] },
  // Airport Express / Tung Chung Line (Teal)
  { color: '#14b8a6', pts: [[114.158, 22.285], [114.161, 22.305], [114.107, 22.358], [114.036, 22.336], [113.941, 22.289], [113.936, 22.316]] },
];

const HK_MOUNTAINS_WGS84: { nameZh: string; nameEn: string; elev: string; lat: number; lon: number }[] = [
  { nameZh: '扯旗山（太平山）', nameEn: 'Victoria Peak', elev: '552m', lat: 22.2759, lon: 114.1455 },
  { nameZh: '獅子山', nameEn: 'Lion Rock', elev: '495m', lat: 22.3528, lon: 114.1872 },
  { nameZh: '大東山', nameEn: 'Sunset Peak', elev: '869m', lat: 22.2564, lon: 113.9531 },
];

function wgs84PolylineToSvgPath(pts: [number, number][], mode: RegionalZoomMode): string {
  return pts
    .map(([lon, lat], idx) => {
      const [x, y] = projectWgs84ToRegionalSvg(lat, lon, mode);
      return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');
}

function wgs84RingToSvgPath(ring: [number, number][], mode: RegionalZoomMode): string {
  return (
    ring
      .map(([lon, lat], idx) => {
        const [x, y] = projectWgs84ToRegionalSvg(lat, lon, mode);
        return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
      })
      .join(' ') + ' Z'
  );
}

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
  const [regionalZoom, setRegionalZoom] = useState<RegionalZoomMode>('hk_full');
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

  // Search results across ALL curated spots, parks/wheel, piers, verified named buildings, POIs & street names!
  // Supports merged Traditional Chinese, Simplified Chinese & English aliases (Task A04).
  const searchResults = useMemo(() => {
    const rawQuery = searchText.trim();
    const q = normalizeHKText(rawQuery);
    if (!q) return [];
    const out: MapSelection[] = [];
    for (const spot of CENTRAL_CURATED_SPOTS) {
      const corpus = normalizeHKText(`${spot.name['zh-HK']} ${spot.name['zh-CN']} ${spot.name.en}`);
      if (matchesNormalizedQuery(corpus, rawQuery)) {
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
      const corpus = normalizeHKText(`${park.zh} ${park.en}`);
      if (matchesNormalizedQuery(corpus, rawQuery) && park.pts.length > 0) {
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
      if (matchesNormalizedQuery(normalizeHKText(sl.label), rawQuery)) {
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
      const verifiedName = getReliableBuildingName(b, lang);
      if (!verifiedName) continue;
      const corpus = buildBuildingSearchCorpus(b);
      if (matchesNormalizedQuery(corpus, rawQuery)) {
        out.push({
          x: b.cx,
          z: b.cz,
          title: verifiedName,
          subtitle: `${b.en && b.zh && b.en !== b.zh ? `${b.en} · ` : ''}${Math.round(b.h)}m`,
          badge: 'BUILDING',
        });
      }
      if (out.length >= 18) break;
    }
    for (const p of CENTRAL_POIS) {
      const corpus = normalizeHKText(`${p.zh} ${p.en}`);
      if (matchesNormalizedQuery(corpus, rawQuery)) {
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

    // 11. Active Waypoint Street-Following A* Route & Selection Pin (Task A07)
    if (waypoint) {
      ctx.save();
      ctx.setLineDash([8 / view.zoom, 5 / view.zoom]);
      ctx.strokeStyle = '#f8d493';
      ctx.lineWidth = 3.0 / view.zoom;
      ctx.beginPath();
      if (waypoint.route && waypoint.route.length >= 2) {
        ctx.moveTo(waypoint.route[0][0], waypoint.route[0][1]);
        for (let i = 1; i < waypoint.route.length; i++) {
          ctx.lineTo(waypoint.route[i][0], waypoint.route[i][1]);
        }
      } else {
        ctx.moveTo(playerPosition[0], playerPosition[2]);
        ctx.lineTo(waypoint.x, waypoint.z);
      }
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
      const verifiedName = getReliableBuildingName(b, lang);
      if (verifiedName) {
        setSelection({
          x: b.cx,
          z: b.cz,
          title: verifiedName,
          subtitle: `${Math.round(b.h)}m · ${Math.round(b.area)}m²`,
          badge: 'BUILDING',
        });
      } else {
        // Task A04: No fabricated name; display verified street hint or OSM contour ID queued for audit
        const audit = getUnnamedBuildingAuditInfo(b.id);
        const streetHint = lang === 'en' ? audit?.nearestStreetEn || audit?.nearestStreetZh : audit?.nearestStreetZh || audit?.nearestStreetEn;
        setSelection({
          x: b.cx,
          z: b.cz,
          title: streetHint
            ? lang === 'en'
              ? `Near ${streetHint} (Unnamed)`
              : `${streetHint}旁（待核名輪廓）`
            : `OSM #${b.id}`,
          subtitle: `OSM #${b.id} · ${Math.round(b.h)}m · ${Math.round(b.area)}m²`,
          badge: lang === 'en' ? 'NAME AUDIT' : '待核名',
        });
      }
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
    const dest = centralApproach(sel.x, sel.z);
    const route = computeWalkingRoute(playerPosition[0], playerPosition[2], dest.x, dest.z);
    const category =
      sel.badge === 'MTR'
        ? 'platform'
        : sel.badge === 'CENTRAL SPOT' || sel.badge === 'LANDMARK'
          ? 'photo'
          : sel.badge === 'BUILDING'
            ? 'entrance'
            : 'street';
    setWaypoint({ ...dest, label: sel.title, category, route });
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

              {/* Floating Hover Tooltip (Task A04: zero fabricated fallback names) */}
              {hovered && !dragging && (hovered.poi || (hovered.bld && getReliableBuildingName(hovered.bld, lang))) && (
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
                      : getReliableBuildingName(hovered.bld!, lang)}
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
          /* ======================== TAB 2: WGS84-PROJECTED HONG KONG REGIONAL PLAN (Tasks A01 & A03) ======================== */
          <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
            <div
              style={{
                flex: 1,
                position: 'relative',
                background: 'radial-gradient(ellipse at 52% 48%, #0e2438 0%, #071220 55%, #040912 100%)',
                overflow: 'hidden',
              }}
            >
              {/* Regional Zoom Controls (Independent Airport Zoom + Harbour Core + Full HK) */}
              <div
                style={{
                  position: 'absolute',
                  top: 14,
                  left: 16,
                  zIndex: 6,
                  display: 'flex',
                  gap: 6,
                  flexWrap: 'wrap',
                }}
              >
                {(
                  [
                    { id: 'hk_full', label: lang === 'en' ? 'Full HK (6 Sites)' : '全港視圖（含赤鱲角）' },
                    { id: 'harbour_core', label: lang === 'en' ? 'Harbour Core' : '維港核心放大' },
                    { id: 'airport_focus', label: lang === 'en' ? 'Chek Lap Kok Zoom' : '赤鱲角獨立縮放' },
                  ] as const
                ).map((m) => {
                  const active = regionalZoom === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setRegionalZoom(m.id)}
                      className="hk-glass-strong"
                      style={{
                        padding: '5px 11px',
                        borderRadius: 999,
                        fontSize: 11,
                        cursor: 'pointer',
                        color: active ? '#f8d493' : 'rgba(244,239,230,0.72)',
                        borderColor: active ? 'rgba(217, 167, 96, 0.58)' : 'rgba(244,239,230,0.16)',
                        background: active ? 'rgba(217, 167, 96, 0.2)' : 'rgba(8, 12, 20, 0.72)',
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <svg viewBox="0 0 1000 620" style={{ width: '100%', height: '100%', display: 'block' }}>
                <defs>
                  <linearGradient id="flightRouteGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.9" />
                  </linearGradient>
                </defs>

                {/* Real WGS84-Projected Coastlines (Kowloon, HK Island, Lantau & Chek Lap Kok) */}
                <path
                  d={wgs84RingToSvgPath(KOWLOON_PENINSULA_WGS84, regionalZoom)}
                  fill="#141e2b"
                  stroke="rgba(217, 167, 96, 0.28)"
                  strokeWidth="1.4"
                />
                <path
                  d={wgs84RingToSvgPath(HK_ISLAND_WGS84, regionalZoom)}
                  fill="#172330"
                  stroke="rgba(217, 167, 96, 0.36)"
                  strokeWidth="1.6"
                />
                <path
                  d={wgs84RingToSvgPath(LANTAU_NORTH_WGS84, regionalZoom)}
                  fill="#121b26"
                  stroke="rgba(96, 165, 250, 0.28)"
                  strokeWidth="1.3"
                />
                <path
                  d={wgs84RingToSvgPath(CHEK_LAP_KOK_WGS84, regionalZoom)}
                  fill="#17273b"
                  stroke="rgba(96, 165, 250, 0.62)"
                  strokeWidth="1.5"
                />

                {/* Task A02: Shared-projection HK Major Highways */}
                {HK_MAJOR_ROADS_WGS84.map((pts, idx) => (
                  <path
                    key={`road-${idx}`}
                    d={wgs84PolylineToSvgPath(pts, regionalZoom)}
                    fill="none"
                    stroke="rgba(217, 167, 96, 0.32)"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                ))}

                {/* Task A02: Shared-projection MTR & Airport Express Lines */}
                {HK_RAIL_LINES_WGS84.map((line, idx) => (
                  <path
                    key={`rail-${idx}`}
                    d={wgs84PolylineToSvgPath(line.pts, regionalZoom)}
                    fill="none"
                    stroke={line.color}
                    strokeOpacity="0.62"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                ))}

                {/* Task A02: Projected Mountain Ridge Contours & Elevation Markers */}
                {HK_MOUNTAINS_WGS84.map((m) => {
                  const [mx, my] = projectWgs84ToRegionalSvg(m.lat, m.lon, regionalZoom);
                  if (mx < 24 || mx > 750 || my < 24 || my > 596) return null;
                  return (
                    <g key={m.nameEn} transform={`translate(${mx}, ${my})`} opacity={0.62}>
                      <polygon points="0,-6 5,4 -5,4" fill="none" stroke="#94a3b8" strokeWidth="1" />
                      <text x={8} y={3} fill="rgba(148,163,184,0.8)" fontSize="9">
                        {lang === 'en' ? `${m.nameEn} ${m.elev}` : `${m.nameZh} ${m.elev}`}
                      </text>
                    </g>
                  );
                })}

                {/* Projected Geographic Area Watermarks */}
                {(() => {
                  const [kx, ky] = projectWgs84ToRegionalSvg(22.338, 114.178, regionalZoom);
                  const [hx, hy] = projectWgs84ToRegionalSvg(22.244, 114.185, regionalZoom);
                  const [vx, vy] = projectWgs84ToRegionalSvg(22.292, 114.165, regionalZoom);
                  return (
                    <>
                      <text x={kx} y={ky} textAnchor="middle" fill="rgba(244,239,230,0.2)" fontSize="12" letterSpacing="6">
                        九龍 · KOWLOON
                      </text>
                      <text x={hx} y={hy} textAnchor="middle" fill="rgba(244,239,230,0.2)" fontSize="11.5" letterSpacing="5">
                        香港島 · HK ISLAND
                      </text>
                      <text x={vx} y={vy} textAnchor="middle" fill="rgba(45, 212, 191, 0.35)" fontSize="10.5" letterSpacing="4">
                        維多利亞港 · VICTORIA HARBOUR
                      </text>
                    </>
                  );
                })()}

                {/* Overseas Flight Route (Chek Lap Kok -> Tokyo Overseas Inset) */}
                {(() => {
                  const clk = DISTRICTS.airport;
                  const [ax, ay] = projectWgs84ToRegionalSvg(clk.lat, clk.lon, regionalZoom);
                  const startX = Math.max(40, Math.min(720, ax));
                  const startY = Math.max(80, Math.min(560, ay));
                  const endX = 815;
                  const endY = 128;
                  const ctrlX = (startX + endX) * 0.52;
                  const ctrlY = Math.min(startY, endY) - 68;
                  return (
                    <g>
                      <path
                        d={`M ${startX} ${startY} Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
                        fill="none"
                        stroke="url(#flightRouteGrad)"
                        strokeWidth="1.6"
                        strokeDasharray="6 5"
                      />
                      <text
                        x={ctrlX}
                        y={ctrlY + 12}
                        textAnchor="middle"
                        fill="rgba(147, 197, 253, 0.72)"
                        fontSize="10"
                        letterSpacing="2"
                      >
                        HKG ✈ TYO · 2,900 KM
                      </text>
                    </g>
                  );
                })()}

                {/* 6 Hong Kong Real-Coordinate Locations (+ Hung Hom sub-point inside TST) */}
                {(Object.keys(DISTRICTS) as DistrictId[])
                  .filter((id) => !DISTRICTS[id].isOverseas)
                  .map((id) => {
                    const d = DISTRICTS[id];
                    const isSel = id === selectedDistrictId;
                    const [px, py] = projectWgs84ToRegionalSvg(d.lat, d.lon, regionalZoom);
                    const labelLeft = id === 'central' || id === 'victoria_peak';
                    const labelTop = id === 'airport' || id === 'mong_kok';
                    return (
                      <g key={id}>
                        {/* District Sub-Points (e.g. Hung Hom inside Tsim Sha Tsui) */}
                        {d.subPoints?.map((sp) => {
                          const [sx, sy] = projectWgs84ToRegionalSvg(sp.lat, sp.lon, regionalZoom);
                          return (
                            <g
                              key={sp.id}
                              transform={`translate(${sx}, ${sy})`}
                              onClick={() => setSelectedDistrictId(id)}
                              style={{ cursor: 'pointer' }}
                            >
                              <line
                                x1={px - sx}
                                y1={py - sy}
                                x2={0}
                                y2={0}
                                stroke="rgba(192, 132, 252, 0.4)"
                                strokeDasharray="3 3"
                                strokeWidth="1"
                              />
                              <circle r={4.2} fill="#0b1320" stroke={d.accentColor} strokeWidth="1.5" />
                              <text
                                x={9}
                                y={3}
                                fill="rgba(244,239,230,0.72)"
                                fontSize={10}
                                fontFamily="var(--font-serif)"
                              >
                                {t(sp.name, lang)}
                              </text>
                            </g>
                          );
                        })}

                        <g
                          transform={`translate(${px}, ${py})`}
                          onClick={() => setSelectedDistrictId(id)}
                          style={{ cursor: 'pointer' }}
                        >
                          {(isSel || d.isFull3D) && (
                            <circle
                              r={isSel ? 20 : 15}
                              fill="none"
                              stroke={d.accentColor}
                              strokeWidth={isSel ? 1.8 : 1.1}
                              opacity={isSel ? 0.9 : 0.45}
                            />
                          )}
                          <circle
                            r={d.isFull3D ? 9.5 : 6.5}
                            fill={d.isFull3D ? d.accentColor : '#0b1320'}
                            stroke={d.accentColor}
                            strokeWidth="2.1"
                          />
                          <text
                            x={labelTop ? 0 : labelLeft ? -14 : 14}
                            y={labelTop ? -14 : id === 'victoria_peak' ? 12 : 4}
                            textAnchor={labelTop ? 'middle' : labelLeft ? 'end' : 'start'}
                            fill={d.isFull3D ? '#ffffff' : 'rgba(244,239,230,0.82)'}
                            fontSize={d.isFull3D ? 13 : 11.5}
                            fontWeight={d.isFull3D ? 600 : 500}
                            fontFamily="var(--font-serif)"
                          >
                            {d.number} · {t(d.name, lang)}
                          </text>
                        </g>
                      </g>
                    );
                  })}

                {/* Overseas Inset Box: Tokyo + Separate Mt. Fuji Marker (Task A03) */}
                {(() => {
                  const tokyo = DISTRICTS.tokyo_fuji;
                  const fuji = tokyo.subPoints?.[0];
                  const isSel = selectedDistrictId === 'tokyo_fuji';
                  return (
                    <g
                      onClick={() => setSelectedDistrictId('tokyo_fuji')}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={768}
                        y={28}
                        width={208}
                        height={152}
                        rx={12}
                        fill="rgba(7, 15, 28, 0.88)"
                        stroke={isSel ? '#93c5fd' : 'rgba(147, 197, 253, 0.36)'}
                        strokeWidth={isSel ? 1.8 : 1.2}
                      />
                      <text
                        x={784}
                        y={50}
                        fill="rgba(147, 197, 253, 0.82)"
                        fontSize="10"
                        letterSpacing="2"
                      >
                        {lang === 'en' ? 'OVERSEAS INSET · JAPAN' : '海外插圖 · 日本關東'}
                      </text>
                      {/* Stylized Honshu coastline silhouette */}
                      <path
                        d="M 786 154 C 812 138, 845 142, 875 130 C 906 118, 932 95, 956 76 L 964 166 L 786 166 Z"
                        fill="rgba(30, 58, 95, 0.45)"
                        stroke="rgba(147, 197, 253, 0.28)"
                        strokeWidth="1"
                      />
                      {/* Separate Mt. Fuji Peak Marker (west-southwest of Tokyo) */}
                      <g transform="translate(832, 128)">
                        <polygon
                          points="0,-10 9,6 -9,6"
                          fill="rgba(224, 242, 254, 0.9)"
                          stroke="#93c5fd"
                          strokeWidth="1.2"
                        />
                        <text
                          x={0}
                          y={20}
                          textAnchor="middle"
                          fill="rgba(224, 242, 254, 0.85)"
                          fontSize="10.5"
                          fontFamily="var(--font-serif)"
                        >
                          {fuji ? t(fuji.name, lang) : '富士山'}
                        </text>
                      </g>
                      {/* Tokyo City Node */}
                      <g transform="translate(914, 102)">
                        {isSel && (
                          <circle r={16} fill="none" stroke="#93c5fd" strokeWidth="1.5" opacity="0.85" />
                        )}
                        <circle r={6.5} fill="#0b1320" stroke="#93c5fd" strokeWidth="2.1" />
                        <text
                          x={0}
                          y={-13}
                          textAnchor="middle"
                          fill="#f4efe6"
                          fontSize="12"
                          fontWeight="600"
                          fontFamily="var(--font-serif)"
                        >
                          {tokyo.number} · {t(tokyo.name, lang)}
                        </text>
                      </g>
                    </g>
                  );
                })()}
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
                  SITE {selectedDistrict.number} · {selectedDistrict.lat.toFixed(4)}°N, {selectedDistrict.lon.toFixed(4)}°E
                </div>
                <h2 className="font-serif-hk" style={{ fontSize: 22, fontWeight: 500, margin: '0 0 4px' }}>
                  {t(selectedDistrict.name, lang)}
                </h2>
                <div style={{ fontSize: 12, color: '#f5c67a', marginBottom: 8, fontFamily: 'var(--font-serif)' }}>
                  {t(selectedDistrict.chapterTitle, lang)}
                </div>
                <div style={{ fontSize: 11.5, color: '#9da6b5', marginBottom: 14 }}>{t(selectedDistrict.regionTag, lang)}</div>
                <p style={{ fontSize: 12.5, lineHeight: 1.7, color: 'rgba(244,239,230,0.82)' }}>
                  {t(selectedDistrict.description, lang)}
                </p>

                {selectedDistrict.subPoints && selectedDistrict.subPoints.length > 0 && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(244,239,230,0.08)' }}>
                    <div style={{ fontSize: 10.5, letterSpacing: '0.14em', color: 'rgba(244,239,230,0.52)', marginBottom: 6 }}>
                      {lang === 'en' ? 'SUB-POINTS / MARKERS' : '區內子點 / 獨立標註'}
                    </div>
                    {selectedDistrict.subPoints.map((sp) => (
                      <div key={sp.id} style={{ fontSize: 12, color: '#e2e8f0', marginBottom: 4 }}>
                        · {t(sp.name, lang)}
                        {sp.note ? `（${t(sp.note, lang)}）` : ''}
                      </div>
                    ))}
                  </div>
                )}

                {selectedDistrictId === 'airport' && (
                  <button
                    onClick={() => setRegionalZoom(regionalZoom === 'airport_focus' ? 'hk_full' : 'airport_focus')}
                    style={{
                      marginTop: 14,
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: 8,
                      border: '1px solid rgba(96, 165, 250, 0.45)',
                      background: 'rgba(96, 165, 250, 0.14)',
                      color: '#bfdbfe',
                      cursor: 'pointer',
                      fontSize: 12,
                    }}
                  >
                    {regionalZoom === 'airport_focus'
                      ? lang === 'en'
                        ? 'Back to Full HK View'
                        : '返回全港視圖'
                      : lang === 'en'
                        ? 'Zoom into Chek Lap Kok Airport'
                        : '獨立放大檢視赤鱲角機場'}
                  </button>
                )}
              </div>

              {selectedDistrict.isFull3D ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 11, color: 'rgba(244,239,230,0.55)' }}>
                    {lang === 'en'
                      ? `Unnamed Central footprints queued for audit: ${UNNAMED_BUILDING_AUDIT_QUEUE.length}`
                      : `中環未命名輪廓已入核名隊列：${UNNAMED_BUILDING_AUDIT_QUEUE.length} 棟（無虛構名）`}
                  </div>
                  <div style={{ fontSize: 10.5, color: 'rgba(244,239,230,0.46)', lineHeight: 1.45 }}>
                    © OpenStreetMap · 香港地政總署 Building & 5m DTM (EPSG:2326)
                  </div>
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
                </div>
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
                  {lang === 'en'
                    ? 'Locked — not yet open for 3D exploration (teleport disabled).'
                    : '未開放點位（禁止傳送）。目前集中精雕中環 3D 實景，待中環達標後按同級實景逐區開放。'}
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
