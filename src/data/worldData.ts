import { LocalizedText } from '../i18n/translations';

export type DistrictId =
  | 'central'
  | 'causeway_bay'
  | 'mong_kok'
  | 'tst_hunghom'
  | 'victoria_peak'
  | 'airport'
  | 'tokyo_fuji';

export type TransitMode = 'mtr' | 'taxi' | 'ferry' | 'tram' | 'flight';
export type TimeOfDay = 'afternoon' | 'sunset' | 'night' | 'midnight' | 'dawn';
export type WeatherType = 'clear' | 'overcast' | 'damp' | 'mist' | 'rain' | 'storm';
export type CameraMode = 'third' | 'first' | 'cinematic';

export interface DistrictSubPoint {
  id: string;
  name: LocalizedText;
  lat: number;
  lon: number;
  note?: LocalizedText;
}

export interface DistrictInfo {
  id: DistrictId;
  number: string;
  /** Standard geographic place name shown on map & HUD (Task A03). */
  name: LocalizedText;
  /** Poetic / thematic chapter title reserved for chapter details & narrative UI (Task A03). */
  chapterTitle: LocalizedText;
  regionTag: LocalizedText;
  description: LocalizedText;
  scaleText: string;
  landmarks: LocalizedText[];
  subPoints?: DistrictSubPoint[];
  isFull3D: boolean;
  isOverseas?: boolean;
  /** True WGS84 coordinates used by geoDatum regional projection (Task A01 & A03). */
  lat: number;
  lon: number;
  accentColor: string;
  availableTransits: TransitMode[];
  defaultSpawn: [number, number, number];
  defaultYaw: number;
}

export const DISTRICTS: Record<DistrictId, DistrictInfo> = {
  central: {
    id: 'central',
    number: '03',
    name: {
      'zh-HK': '中環',
      'zh-CN': '中环',
      en: 'Central',
    },
    chapterTitle: {
      'zh-HK': '中環核心實景區 · 浮城十載',
      'zh-CN': '中环核心实景区 · 浮城十载',
      en: 'Central · Decade in Harbour',
    },
    regionTag: {
      'zh-HK': '香港島中環 · 3D 實景已開放',
      'zh-CN': '香港岛中环 · 3D 实景已开放',
      en: 'Central, HK Island · 3D Walkable Live',
    },
    description: {
      'zh-HK': '由畢打街經皇后大道中走上德己立街，或到民光街走一段有蓋天橋。樓宇及街道採用真實地圖資料，部分店面、招牌與步行設施持續按實景核對迭代。',
      'zh-CN': '从毕打街经皇后大道中走上德己立街，或到民光街走一段有盖天桥。楼宇及街道采用真实地图数据，部分店面、招牌与步行设施持续按实景核对迭代。',
      en: 'Walk from Pedder Street up to D’Aguilar Street or cross the covered footbridge along Man Kwong Street.',
    },
    scaleText: '≈ 900 m × 940 m · Central',
    landmarks: [
      { 'zh-HK': '中環天星碼頭海濱長廊', 'zh-CN': '中环天星码头海滨长廊', en: 'Central Star Ferry Promenade' },
      { 'zh-HK': '國際金融中心 IFC & 交易廣場', 'zh-CN': '国际金融中心 IFC & 交易广场', en: 'Two IFC & Exchange Square' },
      { 'zh-HK': '德輔道中 × 畢打街 × 置地廣場', 'zh-CN': '德辅道中 × 毕打街 × 置地广场', en: 'Des Voeux Rd C & Landmark' },
      { 'zh-HK': '香港摩天輪 · AIA 公園', 'zh-CN': '香港摩天轮 · AIA 公园', en: 'HK Observation Wheel' },
      { 'zh-HK': '皇后大道中 × 滙豐總行 × 蘭桂坊', 'zh-CN': '皇后大道中 × 汇丰总行 × 兰桂坊', en: "Queen's Rd C, HSBC & Lan Kwai Fong" },
    ],
    isFull3D: true,
    lat: 22.2822,
    lon: 114.1592,
    accentColor: '#d9a760',
    availableTransits: ['mtr', 'ferry', 'tram', 'taxi'],
    defaultSpawn: [-149.6, 0, 24.2], // Real Pedder St x Des Voeux Rd C!
    defaultYaw: 0,
  },
  causeway_bay: {
    id: 'causeway_bay',
    number: '04',
    name: { 'zh-HK': '銅鑼灣', 'zh-CN': '铜锣湾', en: 'Causeway Bay' },
    chapterTitle: { 'zh-HK': '銅鑼灣霓虹與叮叮軌', 'zh-CN': '铜锣湾霓虹与叮叮轨', en: 'Causeway Bay Neon & Tramway' },
    regionTag: { 'zh-HK': '香港島東 · 未開放（規劃籌建中）', 'zh-CN': '香港岛东 · 未开放（规划筹建中）', en: 'HK Island East · Locked (Planned)' },
    description: {
      'zh-HK': '黃金廣場、時代廣場與軒尼詩道叮叮軌。待中環核心實景定稿後按同級實景標準擴建。',
      'zh-CN': '黄金广场、时代广场与轩尼诗道叮叮轨。待中环核心实景定稿后按同级实景标准扩建。',
      en: 'Golden Plaza, Times Square & Hennessy Rd tramway — scheduled next at the same real-GIS standard.',
    },
    scaleText: 'Planned · Next Phase',
    landmarks: [
      { 'zh-HK': '黃金廣場', 'zh-CN': '黄金广场', en: 'Golden Plaza' },
      { 'zh-HK': '時代廣場', 'zh-CN': '时代广场', en: 'Times Square' },
    ],
    isFull3D: false,
    lat: 22.2802,
    lon: 114.1848,
    accentColor: '#e04f5f',
    availableTransits: ['tram', 'mtr', 'taxi'],
    defaultSpawn: [-149.6, 0, 24.2],
    defaultYaw: 0,
  },
  mong_kok: {
    id: 'mong_kok',
    number: '01',
    name: { 'zh-HK': '旺角', 'zh-CN': '旺角', en: 'Mong Kok' },
    chapterTitle: { 'zh-HK': '旺角老街與舊屋邨', 'zh-CN': '旺角老街与旧屋邨', en: 'Mong Kok Old Streets & Estates' },
    regionTag: { 'zh-HK': '九龍中北 · 未開放（規劃籌建中）', 'zh-CN': '九龙中北 · 未开放（规划筹建中）', en: 'Kowloon North · Locked (Planned)' },
    description: {
      'zh-HK': '彌敦道霓虹長街、朗豪坊周邊、茶餐廳與舊屋邨斜坡。待中環打磨完成後按同級實景挖塊接入。',
      'zh-CN': '弥敦道霓虹长街、朗豪坊周边、茶餐厅与旧屋邨斜坡。待中环打磨完成后按同级实景挖块接入。',
      en: 'Nathan Road neon & old estates — planned at full real-GIS fidelity.',
    },
    scaleText: 'Planned · Future Phase',
    landmarks: [
      { 'zh-HK': '彌敦道霓虹長街', 'zh-CN': '弥敦道霓虹长街', en: 'Nathan Road Neon' },
      { 'zh-HK': '舊屋邨斜坡', 'zh-CN': '旧屋邨斜坡', en: 'Old Housing Estate' },
    ],
    isFull3D: false,
    lat: 22.3193,
    lon: 114.1694,
    accentColor: '#f59e0b',
    availableTransits: ['mtr', 'taxi'],
    defaultSpawn: [-149.6, 0, 24.2],
    defaultYaw: 0,
  },
  tst_hunghom: {
    id: 'tst_hunghom',
    number: '02',
    name: { 'zh-HK': '尖沙咀', 'zh-CN': '尖沙咀', en: 'Tsim Sha Tsui' },
    chapterTitle: { 'zh-HK': '尖沙咀海傍與紅館夜色', 'zh-CN': '尖沙咀海傍与红馆夜色', en: 'TST Waterfront & Coliseum Nights' },
    regionTag: { 'zh-HK': '九龍南岸（含紅磡子點）· 遠景天際線已建成，登岸未開放', 'zh-CN': '九龙南岸（含红磡子点）· 远景天际线已建成，登岸未开放', en: 'Kowloon South (incl. Hung Hom sub-point) · Locked' },
    description: {
      'zh-HK': '現時可從中環天星碼頭正北隔海遠眺真實九龍天際線與 ICC；對岸尖沙咀及紅磡（紅館）登陸漫步區將於下階段按同級實景開放。',
      'zh-CN': '目前可从中环天星码头正北隔海远眺真实九龙天际线与 ICC；对岸尖沙咀及红磡（红馆）登陆漫步区将于下阶段按同级实景开放。',
      en: 'Real Kowloon skyline & ICC stand across the bay from Central Pier; walkable TST & Hung Hom sub-point coming next.',
    },
    scaleText: 'Cross-Harbour Skyline Live · Walkable Planned',
    landmarks: [
      { 'zh-HK': '尖沙咀鐘樓與天星碼頭', 'zh-CN': '尖沙咀钟楼与天星码头', en: 'TST Clock Tower & Pier' },
      { 'zh-HK': '紅磡 · 香港體育館（紅館）', 'zh-CN': '红磡 · 香港体育馆（红馆）', en: 'Hung Hom · HK Coliseum' },
    ],
    subPoints: [
      {
        id: 'hung_hom',
        name: { 'zh-HK': '紅磡', 'zh-CN': '红磡', en: 'Hung Hom' },
        lat: 22.3033,
        lon: 114.1816,
        note: { 'zh-HK': '香港體育館（紅館）', 'zh-CN': '香港体育馆（红馆）', en: 'Hong Kong Coliseum' },
      },
    ],
    isFull3D: false,
    lat: 22.2976,
    lon: 114.1722,
    accentColor: '#c084fc',
    availableTransits: ['ferry', 'mtr', 'taxi'],
    defaultSpawn: [60, 0, -490],
    defaultYaw: 0,
  },
  victoria_peak: {
    id: 'victoria_peak',
    number: '05',
    name: { 'zh-HK': '太平山', 'zh-CN': '太平山', en: 'Victoria Peak' },
    chapterTitle: { 'zh-HK': '太平山霧燈山道', 'zh-CN': '太平山雾灯山道', en: 'Victoria Peak Misty Trail' },
    regionTag: { 'zh-HK': '港島山嶺 · 未開放（規劃籌建中）', 'zh-CN': '港岛山岭 · 未开放（规划筹建中）', en: 'HK Island Peak · Locked (Planned)' },
    description: {
      'zh-HK': '盤山霧燈道、半山公園與俯瞰維港破曉觀景台。',
      'zh-CN': '盘山雾灯道、半山公园与俯瞰维港破晓观景台。',
      en: 'Misty mountain trail & dawn lookout over Victoria Harbour.',
    },
    scaleText: 'Planned · Future Phase',
    landmarks: [
      { 'zh-HK': '山頂破曉觀景台', 'zh-CN': '山顶破晓观景台', en: 'Peak Dawn Overlook' },
    ],
    isFull3D: false,
    lat: 22.2759,
    lon: 114.1455,
    accentColor: '#38bdf8',
    availableTransits: ['tram', 'taxi'],
    defaultSpawn: [220, 0, 195],
    defaultYaw: 0,
  },
  airport: {
    id: 'airport',
    number: '06',
    name: { 'zh-HK': '赤鱲角', 'zh-CN': '赤鱲角', en: 'Chek Lap Kok' },
    chapterTitle: { 'zh-HK': '赤鱲角國際機場 · 離境大堂', 'zh-CN': '赤鱲角国际机场 · 离境大堂', en: "HK Int'l Airport Departure Hall" },
    regionTag: { 'zh-HK': '大嶼山北岸 · 未開放（支持獨立縮放檢視）', 'zh-CN': '大屿山北岸 · 未开放（支持独立缩放检视）', en: 'North Lantau · Locked (Independent Zoom)' },
    description: {
      'zh-HK': '香港國際機場所在島嶼，機場快線直通中環香港站，離境航班屏與舊帆布背包起點。',
      'zh-CN': '香港国际机场所在岛屿，机场快线直通中环香港站，离境航班屏与旧帆布背包起点。',
      en: 'Hong Kong International Airport connected to Central via Airport Express — departure hall planned.',
    },
    scaleText: 'Planned · Future Phase',
    landmarks: [{ 'zh-HK': '香港國際機場離境大堂', 'zh-CN': '香港国际机场离境大堂', en: 'HKIA Departure Hall' }],
    isFull3D: false,
    lat: 22.308,
    lon: 113.9185,
    accentColor: '#60a5fa',
    availableTransits: ['flight', 'taxi'],
    defaultSpawn: [-9.2, 0, -405.7],
    defaultYaw: 0,
  },
  tokyo_fuji: {
    id: 'tokyo_fuji',
    number: '07',
    name: { 'zh-HK': '東京', 'zh-CN': '东京', en: 'Tokyo' },
    chapterTitle: { 'zh-HK': '富士山雪夜 · 攔路雨偏似雪花', 'zh-CN': '富士山雪夜 · 拦路雨偏似雪花', en: 'Tokyo Snow Night & Mt. Fuji' },
    regionTag: { 'zh-HK': '海外插圖與航線 · 未開放（另標富士山）', 'zh-CN': '海外插图与航线 · 未开放（另标富士山）', en: 'Overseas Inset & Air Route · Locked' },
    description: {
      'zh-HK': '攔路雨偏似雪花，東京雪夜街角與遠景富士山。以海外插圖與跨海航線獨立呈現，開放前禁止傳送。',
      'zh-CN': '拦路雨偏似雪花，东京雪夜街角与远景富士山。以海外插图与跨海航线独立呈现，开放前禁止传送。',
      en: 'Tokyo snowy street corner & distant Mount Fuji, shown in an overseas inset with flight route from HKG.',
    },
    scaleText: 'Planned · Overseas Box',
    landmarks: [
      { 'zh-HK': '東京雪夜街角', 'zh-CN': '东京雪夜街角', en: 'Tokyo Snow Street' },
      { 'zh-HK': '富士山遠景', 'zh-CN': '富士山远景', en: 'Mt. Fuji Vista' },
    ],
    subPoints: [
      {
        id: 'mt_fuji',
        name: { 'zh-HK': '富士山', 'zh-CN': '富士山', en: 'Mt. Fuji' },
        lat: 35.3606,
        lon: 138.7274,
        note: { 'zh-HK': '3,776m · 獨立標註', 'zh-CN': '3,776m · 独立标注', en: '3,776m · Separate Marker' },
      },
    ],
    isFull3D: false,
    isOverseas: true,
    lat: 35.6762,
    lon: 139.6503,
    accentColor: '#93c5fd',
    availableTransits: ['flight'],
    defaultSpawn: [60, 0, -490],
    defaultYaw: 0,
  },
};

export interface SpawnPreset {
  id: string;
  title: LocalizedText;
  flavor: LocalizedText;
  district: DistrictId;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  position: [number, number, number];
  yaw: number;
}

// All 4 spawn presets verified 100% open on REAL Central Hong Kong streets & waterfront!
export const SPAWN_PRESETS: SpawnPreset[] = [
  {
    id: 'pedder_after_work',
    title: { 'zh-HK': '畢打街 × 德輔道中剛下班', 'zh-CN': '毕打街 × 德辅道中刚下班', en: 'Pedder St · Just Off Work' },
    flavor: {
      'zh-HK': '置地廣場、歷山大廈與遮打大廈環抱嘅中環十字路口，腳下係真實叮叮車軌與沿街燈箱。',
      'zh-CN': '置地广场、历山大厦与遮打大厦环抱的中环十字路口，脚下是真实叮叮车轨与沿街灯箱。',
      en: 'Right at Pedder St & Des Voeux Rd C beside Landmark, Alexandra House & real tram tracks.',
    },
    district: 'central',
    timeOfDay: 'sunset',
    weather: 'clear',
    position: [-149.6, 0, 24.2],
    yaw: 0.15,
  },
  {
    id: 'star_ferry_promenade',
    title: { 'zh-HK': '中環天星碼頭海濱', 'zh-CN': '中环天星码头海滨', en: 'Star Ferry Pier Waterfront' },
    flavor: {
      'zh-HK': '企喺中環七號碼頭花崗岩海濱長廊，眼前係愛德華復興鐘樓、晨星號天星小輪，隔海遠眺九龍 ICC 與獅子山。',
      'zh-CN': '站在中环七号码头花岗岩海滨长廊，眼前是爱德华复兴钟楼、晨星号天星小轮，隔海远眺九龙 ICC 与狮子山。',
      en: 'On Central Pier 7 granite promenade facing the Edwardian Clock Tower, moored Morning Star ferry, and Kowloon ICC across the harbour.',
    },
    district: 'central',
    timeOfDay: 'sunset',
    weather: 'clear',
    position: [154, 0, -506],
    yaw: -0.92,
  },
  {
    id: 'observation_wheel',
    title: { 'zh-HK': '香港摩天輪 · 海濱廣場', 'zh-CN': '香港摩天轮 · 海滨广场', en: 'HK Observation Wheel Plaza' },
    flavor: {
      'zh-HK': '企喺 60 米高嘅中環海濱摩天輪前方，一側係維港晚風，一側係中環金融天際線。',
      'zh-CN': '站在 60 米高的中环海滨摩天轮前方，一侧是维港晚风，一侧是中环金融天际线。',
      en: 'Facing the 60m Hong Kong Observation Wheel between Victoria Harbour and the Central skyline.',
    },
    district: 'central',
    timeOfDay: 'sunset',
    weather: 'clear',
    position: [267, 0, -264],
    yaw: 0.064,
  },
  {
    id: 'lan_kwai_fong',
    title: { 'zh-HK': '蘭桂坊 · 皇后大道中夜步', 'zh-CN': '兰桂坊 · 皇后大道中夜步', en: 'Lan Kwai Fong Night Walk' },
    flavor: {
      'zh-HK': '沿德己立街上坡，看看路旁的簷篷、卷閘與燈箱。',
      'zh-CN': '沿德己立街上坡，看看路旁的檐篷、卷闸与灯箱。',
      en: 'Walk uphill past awnings, shutters and illuminated shop signs.',
    },
    district: 'central',
    timeOfDay: 'night',
    weather: 'mist',
    position: [-350, 0, 100],
    yaw: 2.218,
  },
];
