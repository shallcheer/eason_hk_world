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

export interface DistrictInfo {
  id: DistrictId;
  number: string;
  name: LocalizedText;
  regionTag: LocalizedText;
  description: LocalizedText;
  scaleText: string;
  landmarks: LocalizedText[];
  isFull3D: boolean;
  mapX: number;
  mapY: number;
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
      'zh-HK': '中環核心實景區',
      'zh-CN': '中环核心实景区',
      en: 'Central · Real GIS World',
    },
    regionTag: {
      'zh-HK': '香港島中環 · 靜態街景 v0.2',
      'zh-CN': '香港岛中环 · 静态街景 v0.2',
      en: 'Central HK · Static streetscape v0.2',
    },
    description: {
      'zh-HK': '由畢打街經皇后大道中走上德己立街，或到民光街走一段有蓋天橋。樓宇及街道採用地圖資料，部分店面、招牌與步行設施為示意設計。',
      'zh-CN': '从毕打街经皇后大道中走上德己立街，或到民光街走一段有盖天桥。楼宇及街道采用地图数据，部分店面、招牌与步行设施为示意设计。',
      en: 'Walk from Pedder Street up to D’Aguilar Street or cross the covered footbridge. Some shops, signs and walkways are illustrative.',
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
    mapX: 492,
    mapY: 365,
    accentColor: '#d9a760',
    availableTransits: ['mtr', 'ferry', 'tram', 'taxi'],
    defaultSpawn: [-149.6, 0, 24.2], // Real Pedder St x Des Voeux Rd C!
    defaultYaw: 0,
  },
  causeway_bay: {
    id: 'causeway_bay',
    number: '04',
    name: { 'zh-HK': '銅鑼灣霓虹區', 'zh-CN': '铜锣湾霓虹区', en: 'Causeway Bay' },
    regionTag: { 'zh-HK': '香港島東 · 下一階段實景開發', 'zh-CN': '香港岛东 · 下一阶段实景开发', en: 'HK Island East · Planned' },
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
    mapX: 615,
    mapY: 362,
    accentColor: '#e04f5f',
    availableTransits: ['tram', 'mtr', 'taxi'],
    defaultSpawn: [-149.6, 0, 24.2],
    defaultYaw: 0,
  },
  mong_kok: {
    id: 'mong_kok',
    number: '01',
    name: { 'zh-HK': '旺角老街與舊屋邨', 'zh-CN': '旺角老街与旧屋邨', en: 'Mong Kok' },
    regionTag: { 'zh-HK': '九龍中北 · 規劃籌建中', 'zh-CN': '九龙中北 · 规划筹建中', en: 'Kowloon North · Planned' },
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
    mapX: 525,
    mapY: 168,
    accentColor: '#f59e0b',
    availableTransits: ['mtr', 'taxi'],
    defaultSpawn: [-149.6, 0, 24.2],
    defaultYaw: 0,
  },
  tst_hunghom: {
    id: 'tst_hunghom',
    number: '02',
    name: { 'zh-HK': '尖沙咀 — 紅磡海傍', 'zh-CN': '尖沙咀 — 红磡海傍', en: 'TST & Hung Hom' },
    regionTag: { 'zh-HK': '九龍南岸 · 遠景實景天際線已建成（登岸開發中）', 'zh-CN': '九龙南岸 · 远景实景天际线已建成（登岸开发中）', en: 'Kowloon South · Skyline Live, Walkable Planned' },
    description: {
      'zh-HK': '現時可從中環天星碼頭正北隔海遠眺真實九龍天際線與 ICC；對岸登陸漫步區將於下階段按同級實景開放。',
      'zh-CN': '目前可从中环天星码头正北隔海远眺真实九龙天际线与 ICC；对岸登陆漫步区将于下阶段按同级实景开放。',
      en: 'Real Kowloon skyline & ICC already stand across the bay from Central Pier; walkable TST streets coming next.',
    },
    scaleText: 'Cross-Harbour Skyline Live · Walkable Planned',
    landmarks: [
      { 'zh-HK': '香港體育館（紅館）', 'zh-CN': '香港体育馆（红馆）', en: 'HK Coliseum' },
      { 'zh-HK': '尖沙咀鐘樓與天星碼頭', 'zh-CN': '尖沙咀钟楼与天星码头', en: 'TST Clock Tower & Pier' },
    ],
    isFull3D: false,
    mapX: 562,
    mapY: 274,
    accentColor: '#c084fc',
    availableTransits: ['ferry', 'mtr', 'taxi'],
    defaultSpawn: [60, 0, -490],
    defaultYaw: 0,
  },
  victoria_peak: {
    id: 'victoria_peak',
    number: '05',
    name: { 'zh-HK': '太平山霧燈山道', 'zh-CN': '太平山雾灯山道', en: 'Victoria Peak' },
    regionTag: { 'zh-HK': '港島山嶺 · 規劃籌建中', 'zh-CN': '港岛山岭 · 规划筹建中', en: 'HK Island Peak · Planned' },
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
    mapX: 454,
    mapY: 452,
    accentColor: '#38bdf8',
    availableTransits: ['tram', 'taxi'],
    defaultSpawn: [220, 0, 195],
    defaultYaw: 0,
  },
  airport: {
    id: 'airport',
    number: '06',
    name: { 'zh-HK': '赤鱲角國際機場', 'zh-CN': '赤鱲角国际机场', en: "HK Int'l Airport" },
    regionTag: { 'zh-HK': '大嶼山北岸 · 規劃籌建中', 'zh-CN': '大屿山北岸 · 规划筹建中', en: 'Lantau West · Planned' },
    description: {
      'zh-HK': '機場快線直通中環香港站，離境航班屏與舊帆布背包起點。',
      'zh-CN': '机场快线直通中环香港站，离境航班屏与旧帆布背包起点。',
      en: 'Connected to Central via Airport Express — departure hall planned.',
    },
    scaleText: 'Planned · Future Phase',
    landmarks: [{ 'zh-HK': '離境航班大屏', 'zh-CN': '离境航班大屏', en: 'Departure Board' }],
    isFull3D: false,
    mapX: 145,
    mapY: 342,
    accentColor: '#60a5fa',
    availableTransits: ['flight', 'taxi'],
    defaultSpawn: [-9.2, 0, -405.7],
    defaultYaw: 0,
  },
  tokyo_fuji: {
    id: 'tokyo_fuji',
    number: '07',
    name: { 'zh-HK': '東京 · 富士山雪夜', 'zh-CN': '东京 · 富士山雪夜', en: 'Tokyo & Mt. Fuji' },
    regionTag: { 'zh-HK': '異地獨立箱庭 · 規劃籌建中', 'zh-CN': '异地独立箱庭 · 规划筹建中', en: 'Overseas Diorama · Planned' },
    description: {
      'zh-HK': '攔路雨偏似雪花，東京雪夜街角與遠景富士山。',
      'zh-CN': '拦路雨偏似雪花，东京雪夜街角与远景富士山。',
      en: 'Tokyo snowy street corner & distant Mount Fuji.',
    },
    scaleText: 'Planned · Overseas Box',
    landmarks: [{ 'zh-HK': '東京雪夜街角', 'zh-CN': '东京雪夜街角', en: 'Tokyo Snow Street' }],
    isFull3D: false,
    mapX: 848,
    mapY: 118,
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
