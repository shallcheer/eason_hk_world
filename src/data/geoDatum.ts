/**
 * Canonical Geographic Datum & Projection for Eason HK World (Task A01).
 *
 * Single source of truth shared across:
 * - src/data/realCentralGIS.ts (Central OSM footprints, roads, piers, POIs)
 * - src/data/hkRealCityData.ts (Surrounding HK Island & Kowloon skyline buildings, rebased to WORLD_DATUM)
 * - src/data/centralHeights.ts (HK Lands Dept 5m DTM, HK1980 Grid EPSG:2326 anchored at origin)
 * - src/components/HongKongMapModal.tsx (Regional Hong Kong map projection)
 *
 * Conventions:
 * - CRS: Local tangent metric grid anchored at WGS84 (22.2822°N, 114.1592°E) / HK1980 Grid EPSG:2326
 * - +X = East (meters), -Z = North (meters), +Z = South (meters)
 * - +Y = Up (meters), Y = 0.0m = Central Harbourfront Apron (≈ +5.0m HKPD)
 * - No secondary ad-hoc Z shifts permitted in renderers.
 */

export const WORLD_DATUM = {
  crs: 'WGS84-LocalMetric / HK1980-EPSG:2326',
  originLat: 22.2822,
  originLon: 114.1592,
  /** Legacy hkRealCityData export had origin at 22.2852°N (+0.0030° = +333.3m); now permanently baked out. */
  legacySecondaryOriginLat: 22.2852,
  harbourDatumHkpdMeters: 5.0,
  metersPerDegLat: 111111,
  metersPerDegLon: 111111 * Math.cos((22.2822 * Math.PI) / 180),
} as const;

export interface Wgs84Coord {
  lat: number;
  lon: number;
}

export interface WorldXZ {
  x: number;
  z: number;
}

/** Forward projection: WGS84 (lat, lon) -> World metric (x East, z South). */
export function wgs84ToWorld(lat: number, lon: number): WorldXZ {
  return {
    x: (lon - WORLD_DATUM.originLon) * WORLD_DATUM.metersPerDegLon,
    z: -(lat - WORLD_DATUM.originLat) * WORLD_DATUM.metersPerDegLat,
  };
}

/** Inverse projection: World metric (x East, z South) -> WGS84 (lat, lon). */
export function worldToWgs84(x: number, z: number): Wgs84Coord {
  return {
    lat: WORLD_DATUM.originLat - z / WORLD_DATUM.metersPerDegLat,
    lon: WORLD_DATUM.originLon + x / WORLD_DATUM.metersPerDegLon,
  };
}

export interface DatumControlPoint {
  id: string;
  name: string;
  lat: number;
  lon: number;
  expectedWorldXZ: [number, number];
}

/** Control points covering waterfront pier, Central intersection, landmark tower, mountain peak & Kowloon ICC. */
export const DATUM_CONTROL_POINTS: DatumControlPoint[] = [
  {
    id: 'pedder_dvrc',
    name: '畢打街 × 德輔道中',
    lat: 22.28198,
    lon: 114.15775,
    expectedWorldXZ: [-149.6, 24.2],
  },
  {
    id: 'two_ifc',
    name: '國際金融中心二期 (Two IFC)',
    lat: 22.28532,
    lon: 114.15931,
    expectedWorldXZ: [11.0, -346.6],
  },
  {
    id: 'central_pier_7',
    name: '中環七號碼頭 (Star Ferry Pier 7)',
    lat: 22.28675,
    lon: 114.1607,
    expectedWorldXZ: [154.0, -506.0],
  },
  {
    id: 'victoria_peak',
    name: '太平山頂 (Victoria Peak)',
    lat: 22.2759,
    lon: 114.1455,
    expectedWorldXZ: [-1408.2, 700.0],
  },
  {
    id: 'kowloon_icc',
    name: '環球貿易廣場 (ICC Kowloon)',
    lat: 22.30338,
    lon: 114.16023,
    expectedWorldXZ: [105.7, -2353.6],
  },
];

export interface RoundTripResidual {
  id: string;
  name: string;
  roundTripMeters: number;
  projectedVsDatasetMeters: number;
}

/** Verify forward + inverse round-trip residual (must be < 1e-6 m) and dataset alignment. */
export function verifyDatumRoundTrip(): RoundTripResidual[] {
  return DATUM_CONTROL_POINTS.map((cp) => {
    const fwd = wgs84ToWorld(cp.lat, cp.lon);
    const inv = worldToWgs84(fwd.x, fwd.z);
    const back = wgs84ToWorld(inv.lat, inv.lon);
    return {
      id: cp.id,
      name: cp.name,
      roundTripMeters: Math.hypot(back.x - fwd.x, back.z - fwd.z),
      projectedVsDatasetMeters: Math.hypot(
        fwd.x - cp.expectedWorldXZ[0],
        fwd.z - cp.expectedWorldXZ[1]
      ),
    };
  });
}

export type RegionalZoomMode = 'hk_full' | 'harbour_core' | 'airport_focus';

export interface RegionalViewport {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

/**
 * Geographic bounding boxes for the Hong Kong Regional Map (Tab 2).
 * All 6 Hong Kong locations + coastlines are projected through this single WGS84 frame.
 */
export const HK_REGIONAL_VIEWPORTS: Record<RegionalZoomMode, RegionalViewport> = {
  // Full Hong Kong view including Chek Lap Kok Airport (Lantau) through Causeway Bay & Mong Kok
  hk_full: {
    minLon: 113.86,
    maxLon: 114.26,
    minLat: 22.20,
    maxLat: 22.365,
  },
  // Focused Victoria Harbour core (Central, Peak, Causeway Bay, TST/Hung Hom, Mong Kok)
  harbour_core: {
    minLon: 114.115,
    maxLon: 114.225,
    minLat: 22.255,
    maxLat: 22.338,
  },
  // Dedicated Chek Lap Kok / North Lantau Airport zoom
  airport_focus: {
    minLon: 113.875,
    maxLon: 114.02,
    minLat: 22.26,
    maxLat: 22.35,
  },
};

/** Project real WGS84 coordinates into the 1000x620 regional SVG map canvas. */
export function projectWgs84ToRegionalSvg(
  lat: number,
  lon: number,
  mode: RegionalZoomMode,
  width = 1000,
  height = 620,
  padding = 42
): [number, number] {
  const vp = HK_REGIONAL_VIEWPORTS[mode];
  const cosLat = Math.cos(((vp.minLat + vp.maxLat) * 0.5 * Math.PI) / 180);
  const spanX = (vp.maxLon - vp.minLon) * cosLat;
  const spanY = vp.maxLat - vp.minLat;
  const availW = width - padding * 2;
  const availH = height - padding * 2;
  const scale = Math.min(availW / spanX, availH / spanY);
  const offsetX = padding + (availW - spanX * scale) * 0.5;
  const offsetY = padding + (availH - spanY * scale) * 0.5;

  const x = offsetX + (lon - vp.minLon) * cosLat * scale;
  const y = offsetY + (vp.maxLat - lat) * scale;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}
