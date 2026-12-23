import * as THREE from 'three';
import { WeatherType } from '../data/worldData';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export const HK_LAT = 22.3193;
export const HK_LON = 114.1694;
export const HK_TZ_OFFSET = 8; // UTC+8

export interface HKNowInfo {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  decimalHour: number; // 0..24
  timeString: string; // "19:45"
  dateString: string; // "2026.12.20"
  season: SeasonType;
}

export interface HKSolarTimes {
  sunriseHour: number;
  sunsetHour: number;
  sunriseString: string;
  sunsetString: string;
  dayLengthHours: number;
}

export interface DynamicAtmosphere {
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  skyBottom: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosition: [number, number, number];
  sunElevationDeg: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  waterBase: THREE.Color;
  waterHighlight: THREE.Color;
  neonStrength: number;
  windowStrength: number;
  roadRoughness: number;
  roadMetalness: number;
  rainOpacity: number;
  cloudCoverage: number;
  isNight: boolean;
}

export function formatDecimalHour(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  let hh = Math.floor(norm);
  let mm = Math.round((norm - hh) * 60);
  if (mm === 60) {
    mm = 0;
    hh = (hh + 1) % 24;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function seasonFromMonth(month: number): SeasonType {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

export function getHongKongNow(): HKNowInfo {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const year = Number(parts.year) || now.getFullYear();
  const month = Number(parts.month) || now.getMonth() + 1;
  const day = Number(parts.day) || now.getDate();
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute) || 0;
  const decimalHour = hour + minute / 60;
  return {
    year,
    month,
    day,
    hour,
    minute,
    decimalHour,
    timeString: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    dateString: `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`,
    season: seasonFromMonth(month),
  };
}

function getDayOfYear(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 0);
  const curr = Date.UTC(year, month - 1, day);
  return Math.floor((curr - start) / 86400000);
}

/**
 * Exact NOAA Solar Ephemeris calculation for Hong Kong (22.3193°N, 114.1694°E, UTC+8)
 */
export function computeHKSolarTimes(year: number, month: number, day: number): HKSolarTimes {
  const doy = getDayOfYear(year, month, day);
  const gamma = ((2 * Math.PI) / 365) * (doy - 1);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const latRad = (HK_LAT * Math.PI) / 180;
  const zenithRad = (90.833 * Math.PI) / 180;
  const cosHa =
    Math.cos(zenithRad) / (Math.cos(latRad) * Math.cos(decl)) - Math.tan(latRad) * Math.tan(decl);
  const haDeg = (Math.acos(Math.max(-1, Math.min(1, cosHa))) * 180) / Math.PI;

  const sunriseMin = 720 - 4 * (HK_LON + haDeg) - eqTime + HK_TZ_OFFSET * 60;
  const sunsetMin = 720 - 4 * (HK_LON - haDeg) - eqTime + HK_TZ_OFFSET * 60;

  const sunriseHour = sunriseMin / 60;
  const sunsetHour = sunsetMin / 60;

  return {
    sunriseHour,
    sunsetHour,
    sunriseString: formatDecimalHour(sunriseHour),
    sunsetString: formatDecimalHour(sunsetHour),
    dayLengthHours: sunsetHour - sunriseHour,
  };
}

/**
 * Computes real 3D sun vector in our Hong Kong world coordinate system:
 * +X = East, -X = West, -Z = North (Kowloon), +Z = South (Victoria Peak), +Y = Up
 */
export function computeSunVector(
  decimalHour: number,
  season: SeasonType,
  solar: HKSolarTimes
): { pos: [number, number, number]; elevationDeg: number } {
  const noon = (solar.sunriseHour + solar.sunsetHour) / 2;
  const halfDay = Math.max(4.5, (solar.sunsetHour - solar.sunriseHour) / 2);
  // Normalized phase: -1 at sunrise (East), 0 at solar noon (South), +1 at sunset (West)
  const phase = (decimalHour - noon) / halfDay;

  // Seasonal max solar altitude in Hong Kong (~44° in winter, ~89° in summer)
  const maxAltDeg =
    season === 'summer' ? 82 : season === 'spring' ? 72 : season === 'autumn' ? 66 : 45;
  const elevDeg = Math.cos(Math.max(-1.6, Math.min(1.6, phase)) * (Math.PI / 2)) * maxAltDeg;
  const elevRad = (elevDeg * Math.PI) / 180;

  // Azimuth: rises slightly East (+X), arcs across South (+Z) in winter/autumn, sets West (-X)
  const azRad = phase * (Math.PI / 2); // -PI/2 East -> 0 South -> +PI/2 West
  const dist = 620;
  const horiz = Math.cos(Math.max(-0.25, elevRad)) * dist;
  const x = -Math.sin(azRad) * horiz; // East (+X) at morning (phase < 0), West (-X) at sunset (phase > 0)
  const y = Math.sin(elevRad) * dist;
  const southBias = season === 'winter' ? 0.82 : season === 'summer' ? 0.18 : 0.48;
  const z = Math.cos(azRad) * horiz * southBias;

  return {
    pos: [x, Math.max(18, y), z],
    elevationDeg: elevDeg,
  };
}

interface SkyKeyframe {
  t: number; // 0..1 relative to solar cycle or absolute normalized
  skyTop: THREE.Color;
  skyHorizon: THREE.Color;
  skyBottom: THREE.Color;
  fog: THREE.Color;
  sun: THREE.Color;
  sunInt: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  waterBase: THREE.Color;
  waterHi: THREE.Color;
  neon: number;
  windows: number;
  fogDensity: number;
}

function makeKeyframes(solar: HKSolarTimes): SkyKeyframe[] {
  const sr = solar.sunriseHour;
  const ss = solar.sunsetHour;
  return [
    // Deep Midnight (00:00)
    {
      t: 0,
      skyTop: new THREE.Color('#02060f'),
      skyHorizon: new THREE.Color('#0a1b2c'),
      skyBottom: new THREE.Color('#050d17'),
      fog: new THREE.Color('#091522'),
      sun: new THREE.Color('#6f96c9'),
      sunInt: 0.34,
      hemiSky: new THREE.Color('#132a42'),
      hemiGround: new THREE.Color('#0c1118'),
      hemiInt: 0.62,
      waterBase: new THREE.Color('#040c16'),
      waterHi: new THREE.Color('#349a9e'),
      neon: 1.55,
      windows: 1.05,
      fogDensity: 0.00145,
    },
    // Pre-Dawn Blue Hour
    {
      t: Math.max(2.5, sr - 1.15),
      skyTop: new THREE.Color('#0c1a33'),
      skyHorizon: new THREE.Color('#4a4f78'),
      skyBottom: new THREE.Color('#141c2c'),
      fog: new THREE.Color('#1c273b'),
      sun: new THREE.Color('#95b2e0'),
      sunInt: 0.52,
      hemiSky: new THREE.Color('#3b5178'),
      hemiGround: new THREE.Color('#171c26'),
      hemiInt: 0.72,
      waterBase: new THREE.Color('#0c192b'),
      waterHi: new THREE.Color('#8ea9d4'),
      neon: 0.95,
      windows: 0.75,
      fogDensity: 0.00155,
    },
    // Sunrise (real today's HK sunrise!)
    {
      t: sr,
      skyTop: new THREE.Color('#1f3c68'),
      skyHorizon: new THREE.Color('#f09d6e'),
      skyBottom: new THREE.Color('#2c2e42'),
      fog: new THREE.Color('#5a4d5c'),
      sun: new THREE.Color('#ffb575'),
      sunInt: 1.45,
      hemiSky: new THREE.Color('#7a8fb5'),
      hemiGround: new THREE.Color('#2c2628'),
      hemiInt: 0.88,
      waterBase: new THREE.Color('#162a3d'),
      waterHi: new THREE.Color('#f5b482'),
      neon: 0.42,
      windows: 0.38,
      fogDensity: 0.0013,
    },
    // Late Morning / Midday (Task I01: crisp clear HK visibility, zero milky white washout!)
    {
      t: sr + 2.8,
      skyTop: new THREE.Color('#134c96'),
      skyHorizon: new THREE.Color('#97c4e6'),
      skyBottom: new THREE.Color('#4a6e8c'),
      fog: new THREE.Color('#8bb6d8'),
      sun: new THREE.Color('#fff2de'),
      sunInt: 2.35,
      hemiSky: new THREE.Color('#8ec0e8'),
      hemiGround: new THREE.Color('#3b4148'),
      hemiInt: 0.78,
      waterBase: new THREE.Color('#0f4466'),
      waterHi: new THREE.Color('#b6e0f5'),
      neon: 0.06,
      windows: 0.02,
      fogDensity: 0.00024,
    },
    // Luminous Crisp Hong Kong Afternoon (15:00-15:45 — clear Kowloon skyline & crisp white-wall detail!)
    {
      t: Math.max(sr + 4.5, ss - 1.9),
      skyTop: new THREE.Color('#17539c'),
      skyHorizon: new THREE.Color('#aacae0'),
      skyBottom: new THREE.Color('#4b667a'),
      fog: new THREE.Color('#95b7d1'),
      sun: new THREE.Color('#ffe8c2'),
      sunInt: 2.35,
      hemiSky: new THREE.Color('#92bee0'),
      hemiGround: new THREE.Color('#444340'),
      hemiInt: 0.82,
      waterBase: new THREE.Color('#0e4263'),
      waterHi: new THREE.Color('#f0d8b0'),
      neon: 0.1,
      windows: 0.04,
      fogDensity: 0.00027,
    },
    // Golden-Violet Hong Kong Sunset (real today's HK sunset!)
    {
      t: ss,
      skyTop: new THREE.Color('#1b224a'),
      skyHorizon: new THREE.Color('#f08a60'),
      skyBottom: new THREE.Color('#302034'),
      fog: new THREE.Color('#9c6361'),
      sun: new THREE.Color('#ff8e57'),
      sunInt: 1.65,
      hemiSky: new THREE.Color('#9c6f8c'),
      hemiGround: new THREE.Color('#2c2026'),
      hemiInt: 0.92,
      waterBase: new THREE.Color('#16213a'),
      waterHi: new THREE.Color('#faa270'),
      neon: 1.05,
      windows: 0.9,
      fogDensity: 0.00074,
    },
    // Blue Hour / Early Neon Dusk (ss + 0.75h)
    {
      t: Math.min(22.5, ss + 0.85),
      skyTop: new THREE.Color('#091429'),
      skyHorizon: new THREE.Color('#284468'),
      skyBottom: new THREE.Color('#0d1624'),
      fog: new THREE.Color('#1f3552'),
      sun: new THREE.Color('#7ca3d4'),
      sunInt: 0.58,
      hemiSky: new THREE.Color('#2e4d75'),
      hemiGround: new THREE.Color('#171921'),
      hemiInt: 0.8,
      waterBase: new THREE.Color('#071828'),
      waterHi: new THREE.Color('#46b5b0'),
      neon: 1.48,
      windows: 1.25,
      fogDensity: 0.00084,
    },
    // Neon Night (20:30+)
    {
      t: 21.5,
      skyTop: new THREE.Color('#030813'),
      skyHorizon: new THREE.Color('#132942'),
      skyBottom: new THREE.Color('#07101c'),
      fog: new THREE.Color('#112338'),
      sun: new THREE.Color('#749fd0'),
      sunInt: 0.44,
      hemiSky: new THREE.Color('#1e4063'),
      hemiGround: new THREE.Color('#15161c'),
      hemiInt: 0.76,
      waterBase: new THREE.Color('#05121f'),
      waterHi: new THREE.Color('#3db5aa'),
      neon: 1.62,
      windows: 1.32,
      fogDensity: 0.00088,
    },
    // Wrap back to Midnight (24:00)
    {
      t: 24,
      skyTop: new THREE.Color('#02060f'),
      skyHorizon: new THREE.Color('#0a1b2c'),
      skyBottom: new THREE.Color('#050d17'),
      fog: new THREE.Color('#091522'),
      sun: new THREE.Color('#6f96c9'),
      sunInt: 0.34,
      hemiSky: new THREE.Color('#132a42'),
      hemiGround: new THREE.Color('#0c1118'),
      hemiInt: 0.62,
      waterBase: new THREE.Color('#040c16'),
      waterHi: new THREE.Color('#349a9e'),
      neon: 1.55,
      windows: 1.05,
      fogDensity: 0.00145,
    },
  ];
}

export function computeAtmosphereState(
  decimalHour: number,
  season: SeasonType,
  weather: WeatherType,
  solar: HKSolarTimes
): DynamicAtmosphere {
  const h = ((decimalHour % 24) + 24) % 24;
  const frames = makeKeyframes(solar);

  let a = frames[0];
  let b = frames[frames.length - 1];
  for (let i = 0; i < frames.length - 1; i++) {
    if (h >= frames[i].t && h <= frames[i + 1].t) {
      a = frames[i];
      b = frames[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, b.t - a.t);
  const u = Math.max(0, Math.min(1, (h - a.t) / span));
  // Smoothstep for cinema transitions
  const s = u * u * (3 - 2 * u);

  const skyTop = a.skyTop.clone().lerp(b.skyTop, s);
  const skyHorizon = a.skyHorizon.clone().lerp(b.skyHorizon, s);
  const skyBottom = a.skyBottom.clone().lerp(b.skyBottom, s);
  const fogColor = a.fog.clone().lerp(b.fog, s);
  const sunColor = a.sun.clone().lerp(b.sun, s);
  const hemiSky = a.hemiSky.clone().lerp(b.hemiSky, s);
  const hemiGround = a.hemiGround.clone().lerp(b.hemiGround, s);
  const waterBase = a.waterBase.clone().lerp(b.waterBase, s);
  const waterHighlight = a.waterHi.clone().lerp(b.waterHi, s);

  let fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, s);
  let sunIntensity = THREE.MathUtils.lerp(a.sunInt, b.sunInt, s);
  let hemiIntensity = THREE.MathUtils.lerp(a.hemiInt, b.hemiInt, s);
  let neonStrength = THREE.MathUtils.lerp(a.neon, b.neon, s);
  const windowStrength = THREE.MathUtils.lerp(a.windows, b.windows, s);

  // Seasonal Hong Kong atmospheric color grading (春夏秋冬)
  if (season === 'spring') {
    // 回南天: humid jade-teal haze, glossy dampness
    fogColor.lerp(new THREE.Color('#27474a'), 0.22);
    skyHorizon.lerp(new THREE.Color('#6a9694'), 0.16);
    fogDensity *= 1.38;
  } else if (season === 'summer') {
    // 盛夏: vivid azure / magenta-violet twilight, high contrast
    skyTop.lerp(new THREE.Color('#134b9c'), 0.18);
    waterBase.lerp(new THREE.Color('#0c4469'), 0.2);
    sunIntensity *= 1.15;
    fogDensity *= 0.92;
  } else if (season === 'autumn') {
    // 秋高氣爽: crystal clear visibility + warm golden-amber Wong Kar-wai tint
    skyHorizon.lerp(new THREE.Color('#dba069'), 0.2);
    sunColor.lerp(new THREE.Color('#ffbe73'), 0.25);
    fogDensity *= 0.68;
  } else if (season === 'winter') {
    // 十二月冷冬: crisp clear sapphire blue sky (without darkening daytime fog!)
    skyTop.lerp(new THREE.Color('#123a78'), 0.14);
    hemiSky.lerp(new THREE.Color('#8ab3e0'), 0.12);
    fogDensity *= 0.84;
  }

  // Weather modifiers (matte dry concrete kills afternoon glare; wet rain stays glossy!)
  let roadRoughness = season === 'spring' ? 0.48 : 0.72;
  let roadMetalness = season === 'spring' ? 0.14 : 0.05;
  let rainOpacity = 0;
  let cloudCoverage = season === 'spring' ? 0.56 : season === 'summer' ? 0.42 : 0.36;

  if (weather === 'overcast') {
    skyTop.lerp(skyHorizon, 0.72);
    skyTop.lerp(fogColor, 0.28);
    fogColor.lerp(new THREE.Color('#8e9aa6'), 0.45);
    hemiSky.lerp(skyHorizon, 0.42);
    sunIntensity *= 0.22;
    fogDensity = Math.max(fogDensity * 1.95, 0.00058);
    cloudCoverage = 0.88;
  } else if (weather === 'damp') {
    skyTop.lerp(skyHorizon, 0.27);
    sunIntensity *= 0.82;
    roadRoughness = 0.15;
    roadMetalness = 0.38;
    fogDensity *= 1.35;
    cloudCoverage = 0.58;
  } else if (weather === 'mist') {
    fogColor.lerp(new THREE.Color('#a6bac8'), 0.45);
    fogDensity = Math.max(fogDensity * 3.8, 0.00115);
    sunIntensity *= 0.72;
    roadRoughness = 0.26;
    roadMetalness = 0.36;
    cloudCoverage = 0.72;
  } else if (weather === 'rain') {
    fogDensity *= 1.55;
    sunIntensity *= 0.62;
    neonStrength *= 1.15;
    roadRoughness = 0.08;
    roadMetalness = 0.62;
    rainOpacity = 0.44;
    cloudCoverage = 0.84;
  } else if (weather === 'storm') {
    fogDensity *= 2.15;
    sunIntensity *= 0.45;
    skyTop.multiplyScalar(0.65);
    skyHorizon.multiplyScalar(0.7);
    neonStrength *= 1.25;
    roadRoughness = 0.04;
    roadMetalness = 0.76;
    rainOpacity = 0.76;
    cloudCoverage = 0.94;
  }

  const { pos: sunPosition, elevationDeg: sunElevationDeg } = computeSunVector(h, season, solar);
  const isNight = h < solar.sunriseHour - 0.3 || h > solar.sunsetHour + 0.45;

  return {
    skyTop,
    skyHorizon,
    skyBottom,
    fogColor,
    fogDensity,
    sunColor,
    sunIntensity,
    sunPosition,
    sunElevationDeg,
    hemiSky,
    hemiGround,
    hemiIntensity,
    waterBase,
    waterHighlight,
    neonStrength,
    windowStrength,
    roadRoughness,
    roadMetalness,
    rainOpacity,
    cloudCoverage,
    isNight,
  };
}
