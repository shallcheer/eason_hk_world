import type { DistrictId, WeatherType } from './worldData';
import type { DeviceEra } from '../store/phonePayStore';

export interface StoryChapter {
  index: number;
  id: string;
  songTitle: string;
  year: number;
  dateLabel: string;
  defaultHour: number;
  defaultWeather: WeatherType;
  district: DistrictId;
  era: DeviceEra;
  requiredProps: string[];
  brief: string;
  playableVenueId?:
    | 'camera_shop'
    | 'post_office'
    | 'winter_solstice'
    | 'christmas'
    | 'midnight_peak'
    | 'ten_sided_ambush';
}

export interface CentralStoryVenue {
  id:
    | 'camera_shop'
    | 'post_office'
    | 'winter_solstice'
    | 'christmas'
    | 'midnight_peak'
    | 'ten_sided_ambush';
  title: string;
  subtitle: string;
  locationLabel: string;
  xz: [number, number];
  openHours: [number, number]; // [start, end] in 24h
  triggerRadius: number;
}

/** Task J01: Canonical 30-song narrative timeline (present-day main arc + flashback chapters) */
export const STORY_CHAPTERS: StoryChapter[] = [
  {
    index: 1,
    id: 'ch_01_camera',
    songTitle: '沙龍',
    year: 2026,
    dateLabel: '2026年12月18日',
    defaultHour: 16.5,
    defaultWeather: 'clear',
    district: 'central',
    era: '2026_smartphone',
    requiredProps: ['35mm 旁軸相機', 'Kodak Vision3 500T 底片'],
    brief: '於中環支路二手相機行取回調校好的 35mm 旁軸機，定格維港光影的起點。',
    playableVenueId: 'camera_shop',
  },
  {
    index: 2,
    id: 'ch_02_gpo',
    songTitle: '明年今日',
    year: 2026,
    dateLabel: '2026年12月19日',
    defaultHour: 17.4,
    defaultWeather: 'overcast',
    district: 'central',
    era: '2026_smartphone',
    requiredProps: ['郵政總局掛號回執', '舊信封'],
    brief: '康樂廣場郵政總局收件與寄信；若逾 18:00 關門，門外郵筒留有替代線索。',
    playableVenueId: 'post_office',
  },
  {
    index: 3,
    id: 'ch_03_ambush',
    songTitle: '十面埋伏',
    year: 2026,
    dateLabel: '2026年12月20日',
    defaultHour: 19.25,
    defaultWeather: 'damp',
    district: 'central',
    era: '2026_smartphone',
    requiredProps: ['郵局回執', '隨身智能手機', '八達通'],
    brief: '樣章核心：從郵局走到七號碼頭鐘樓，提前、準點或遲到觸發三種錯身結局。',
    playableVenueId: 'ten_sided_ambush',
  },
  {
    index: 4,
    id: 'ch_04_solstice',
    songTitle: '單車',
    year: 2026,
    dateLabel: '2026年12月21日 · 冬至',
    defaultHour: 18.0,
    defaultWeather: 'clear',
    district: 'central',
    era: '2026_smartphone',
    requiredProps: ['冬至手信', '屋企鎖匙'],
    brief: '冬至做節晚飯：提早返去幫手、準時入席、遲到致歉或缺席加班，飯桌留有記憶。',
    playableVenueId: 'winter_solstice',
  },
  {
    index: 5,
    id: 'ch_05_christmas',
    songTitle: 'Lonely Christmas',
    year: 2026,
    dateLabel: '2026年12月24日 · 平安夜',
    defaultHour: 20.5,
    defaultWeather: 'clear',
    district: 'central',
    era: '2026_smartphone',
    requiredProps: ['隨身智能手機', '35mm 旁軸相機'],
    brief: '皇后像廣場與海濱聖誕燈飾巡禮，支援節前、平安夜、節後卸裝三套佈置切換。',
    playableVenueId: 'christmas',
  },
  {
    index: 6,
    id: 'ch_06_midnight_peak',
    songTitle: '浮誇',
    year: 2026,
    dateLabel: '2026年12月25日 · 凌晨',
    defaultHour: 1.5,
    defaultWeather: 'mist',
    district: 'central',
    era: '2026_smartphone',
    requiredProps: ['隨身智能手機', '外套'],
    brief: '01:30 半夜上山岔口抉擇：末班車停運後轉步行或電召紅的士，讀檔保留濃霧與時刻。',
    playableVenueId: 'midnight_peak',
  },
  {
    index: 7,
    id: 'ch_07_memory_1998',
    songTitle: '天下無雙（1998 回憶）',
    year: 1998,
    dateLabel: '1998年11月14日 · 回憶章',
    defaultHour: 17.8,
    defaultWeather: 'sunset' as unknown as WeatherType,
    district: 'central',
    era: '1998_pager',
    requiredProps: ['傳呼機', '實體八達通 / 紙票'],
    brief: '回憶章節自動切換為 1998 傳呼機與實體卡，無移動錢包。',
  },
  {
    index: 8,
    id: 'ch_08_memory_2003',
    songTitle: '歲月如歌（2003 回憶）',
    year: 2003,
    dateLabel: '2003年10月06日 · 回憶章',
    defaultHour: 19.0,
    defaultWeather: 'rain',
    district: 'airport',
    era: '2003_flip',
    requiredProps: ['翻蓋按鍵機', '登機證'],
    brief: '赤鱲角離境大堂與翻蓋按鍵機短訊（待赤鱲角全3D擴建開放）。',
  },
  {
    index: 9,
    id: 'ch_09_k_song',
    songTitle: 'K歌之王',
    year: 2026,
    dateLabel: '2026年12月26日',
    defaultHour: 22.0,
    defaultWeather: 'damp',
    district: 'mong_kok',
    era: '2026_smartphone',
    requiredProps: ['隨身智能手機'],
    brief: '旺角夜檔與霓虹街市預留章節。',
  },
  {
    index: 10,
    id: 'ch_10_cwb',
    songTitle: '黃金時代',
    year: 2026,
    dateLabel: '2026年12月27日',
    defaultHour: 18.5,
    defaultWeather: 'clear',
    district: 'causeway_bay',
    era: '2026_smartphone',
    requiredProps: ['八達通'],
    brief: '銅鑼灣黃金廣場與叮叮車重逢視線預留章節。',
  },
  {
    index: 11,
    id: 'ch_11_tst',
    songTitle: '葡萄成熟時',
    year: 2026,
    dateLabel: '2026年12月28日',
    defaultHour: 21.0,
    defaultWeather: 'clear',
    district: 'tst_hunghom',
    era: '2026_smartphone',
    requiredProps: ['電子門票', '八達通'],
    brief: '尖沙咀海傍與紅館散場人流預留章節。',
  },
  {
    index: 12,
    id: 'ch_12_tokyo',
    songTitle: '富士山下',
    year: 2026,
    dateLabel: '2026年12月31日 · 跨年',
    defaultHour: 23.2,
    defaultWeather: 'mist',
    district: 'tokyo_fuji',
    era: '2026_smartphone',
    requiredProps: ['護照', '35mm 旁軸相機'],
    brief: '東京與富士山雪夜轉場預留章節（不將積雪帶回香港）。',
  },
];

// Normalize ch_07 weather to valid WeatherType
STORY_CHAPTERS[6].defaultWeather = 'clear';

/** Interactive Central Story Venues with real coordinates on the Central GIS map */
export const CENTRAL_STORY_VENUES: CentralStoryVenue[] = [
  {
    id: 'camera_shop',
    title: '老周二手相機行',
    subtitle: '35mm 旁軸機 · 底片暗房沖印（J02）',
    locationLabel: '畢打街支路 · 德輔道中南側',
    xz: [-168, 48],
    openHours: [11, 21.5],
    triggerRadius: 22,
  },
  {
    id: 'post_office',
    title: '香港郵政總局',
    subtitle: '掛號信件 · 郵戳回執與閉門線索（J03）',
    locationLabel: '康樂廣場二號',
    xz: [35.1, -152.8],
    openHours: [8, 18],
    triggerRadius: 26,
  },
  {
    id: 'ten_sided_ambush',
    title: '《十面埋伏》樣章 · 七號碼頭',
    subtitle: '提前 / 準點 / 遲到三線分歧試玩（J07）',
    locationLabel: '中環七號天星碼頭鐘樓下',
    xz: [154, -506],
    openHours: [0, 24],
    triggerRadius: 28,
  },
  {
    id: 'christmas',
    title: '皇后像廣場 · 聖誕燈飾',
    subtitle: '節前 / 平安夜 / 節後三態切換（J05）',
    locationLabel: '遮打道 · 皇后像廣場',
    xz: [82, -26],
    openHours: [0, 24],
    triggerRadius: 26,
  },
  {
    id: 'winter_solstice',
    title: '冬至晚飯 · 歸途選擇',
    subtitle: '早到 / 準點 / 遲到 / 缺席分支（J04）',
    locationLabel: '中環港鐵畢打街口',
    xz: [-149.6, 24.2],
    openHours: [0, 24],
    triggerRadius: 20,
  },
  {
    id: 'midnight_peak',
    title: '半夜上山 · 01:30 岔口',
    subtitle: '末班車停運替代與山道雙線（J06）',
    locationLabel: '花園道纜車總站 / 山道入口',
    xz: [48, 165],
    openHours: [0, 24],
    triggerRadius: 26,
  },
];

/** Proximity 3D transit gates so players tap Octopus in the world, not just inside a menu */
export interface WorldTransitGate {
  id: string;
  kind: 'mtr_entry' | 'mtr_exit' | 'ferry' | 'tram' | 'bus';
  label: string;
  station: string;
  fare: number;
  xz: [number, number];
  radius: number;
}

export const WORLD_TRANSIT_GATES: WorldTransitGate[] = [
  {
    id: 'gate_mtr_pedder',
    kind: 'mtr_entry',
    label: '中環站 D1/G 閘機 · 拍卡入/出閘',
    station: '中環站',
    fare: 10.5,
    xz: [-149.6, 24.2],
    radius: 14,
  },
  {
    id: 'gate_pier7_ferry',
    kind: 'ferry',
    label: '天星七號碼頭上層閘口 · 拍卡過海 ($5.0)',
    station: '中環七號碼頭',
    fare: 5.0,
    xz: [154, -506],
    radius: 18,
  },
  {
    id: 'gate_tram_des_voeux',
    kind: 'tram',
    label: '畢打街電車站 · 前門落車拍卡 ($3.0)',
    station: '畢打街電車站',
    fare: 3.0,
    xz: [-110, 46],
    radius: 14,
  },
  {
    id: 'gate_bus_exchange',
    kind: 'bus',
    label: '交易廣場巴士站 · 15號拍卡 ($10.1)',
    station: '15號往山頂',
    fare: 12.1,
    xz: [-85, -165],
    radius: 16,
  },
];
