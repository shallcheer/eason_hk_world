export type Language = 'zh-HK' | 'zh-CN' | 'en';

export interface LocalizedText {
  'zh-HK': string;
  'zh-CN': string;
  en: string;
}

export const UI_TEXT = {
  gameTitle: {
    'zh-HK': '浮城十載',
    'zh-CN': '浮城十载',
    en: 'DECADE IN HARBOUR',
  },
  gameSubtitle: {
    'zh-HK': 'EASON HK WORLD · 在維港嘅晚燈與破曉之間',
    'zh-CN': 'EASON HK WORLD · 在维港的晚灯与破晓之间',
    en: 'EASON HK WORLD · BETWEEN HARBOUR LIGHTS & DAWN',
  },
  tagline: {
    'zh-HK': '「留住溫度、速度、溫柔同憤怒——呢座城，每一格都唔會重來。」',
    'zh-CN': '「留住温度、速度、温柔和愤怒——这座城，每一格都不会重来。」',
    en: '"Hold the warmth, the pace, the tenderness and ache — no frame of this city ever returns."',
  },
  menu: {
    continue: { 'zh-HK': '繼續旅程', 'zh-CN': '继续旅程', en: 'Continue Journey' },
    newJourney: { 'zh-HK': '新旅程', 'zh-CN': '新旅程', en: 'New Journey' },
    saves: { 'zh-HK': '檔案紀錄', 'zh-CN': '存档记录', en: 'Save Archives' },
    settings: { 'zh-HK': '系統設定', 'zh-CN': '系统设置', en: 'Settings' },
    backToTitle: { 'zh-HK': '返回封面', 'zh-CN': '返回封面', en: 'Return to Title' },
    close: { 'zh-HK': '關閉', 'zh-CN': '关闭', en: 'Close' },
    cancel: { 'zh-HK': '取消', 'zh-CN': '取消', en: 'Cancel' },
    confirm: { 'zh-HK': '確定出發', 'zh-CN': '确定出发', en: 'Depart' },
  },
  spawn: {
    title: { 'zh-HK': '選擇今趟旅程嘅起點', 'zh-CN': '选择这趟旅程的起点', en: 'Choose Your Starting Point' },
    subtitle: {
      'zh-HK': '命運會隨機將你放落香港某個角落；你亦可以親手揀一個出發點。',
      'zh-CN': '命运会随机将你投放在香港某个角落；你也可以亲手选定一个出发点。',
      en: 'Let fate drop you somewhere in Hong Kong, or pick a specific opening scene.',
    },
    randomBtn: { 'zh-HK': '命運隨機起點', 'zh-CN': '命运随机起点', en: 'Random Fate Spawn' },
    randomHint: {
      'zh-HK': '隨機抽取：赤鱲角機場 / 旺角舊居 / 維港海傍 / 中環剛下班',
      'zh-CN': '随机抽取：赤鱲角机场 / 旺角旧居 / 维港海傍 / 中环刚下班',
      en: 'Draws from: Airport Arrival / Mong Kok Home / Victoria Harbour / Central After Work',
    },
    pickManual: { 'zh-HK': '或親手指定起點', 'zh-CN': '或亲手指定起点', en: 'Or choose directly' },
  },
  saves: {
    title: { 'zh-HK': '檔案紀錄 · 膠卷存檔', 'zh-CN': '档案记录 · 胶卷存档', en: 'Film Roll Save Archives' },
    slot: { 'zh-HK': '存檔槽', 'zh-CN': '存档槽', en: 'Slot' },
    empty: { 'zh-HK': '空白底片（未有紀錄）', 'zh-CN': '空白底片（暂无记录）', en: 'Unexposed Roll (Empty)' },
    load: { 'zh-HK': '讀取', 'zh-CN': '读取', en: 'Load' },
    saveNow: { 'zh-HK': '立即存檔', 'zh-CN': '立即存档', en: 'Save Here' },
    delete: { 'zh-HK': '刪除', 'zh-CN': '删除', en: 'Delete' },
    savedToast: { 'zh-HK': '記憶已封存至底片存檔', 'zh-CN': '记忆已封存至底片存档', en: 'Progress archived to film roll' },
  },
  settings: {
    title: { 'zh-HK': '系統與氛圍設定', 'zh-CN': '系统与氛围设置', en: 'System & Atmosphere' },
    language: { 'zh-HK': '介面與劇情語言', 'zh-CN': '界面与剧情语言', en: 'Language' },
    filmGrain: { 'zh-HK': '35mm 膠片顆粒', 'zh-CN': '35mm 胶片颗粒', en: '35mm Film Grain' },
    letterbox: { 'zh-HK': '2.35:1 電影寬銀幕黑邊', 'zh-CN': '2.35:1 电影宽银幕黑边', en: '2.35:1 Cinema Letterbox' },
    bloom: { 'zh-HK': '霓虹電影輝光（Bloom）', 'zh-CN': '霓虹电影辉光（Bloom）', en: 'Neon Cinema Bloom' },
    sensitivity: { 'zh-HK': '鏡頭轉向靈敏度', 'zh-CN': '镜头转向灵敏度', en: 'Camera Sensitivity' },
    on: { 'zh-HK': '開啟', 'zh-CN': '开启', en: 'ON' },
    off: { 'zh-HK': '關閉', 'zh-CN': '关闭', en: 'OFF' },
  },
  hud: {
    mapBtn: { 'zh-HK': '地圖 [M]', 'zh-CN': '地图 [M]', en: 'Map [M]' },
    cameraMode: { 'zh-HK': '視角 [V]', 'zh-CN': '视角 [V]', en: 'View [V]' },
    photoBtn: { 'zh-HK': '快門 [C]', 'zh-CN': '快门 [C]', en: 'Shutter [C]' },
    albumBtn: { 'zh-HK': '相簿', 'zh-CN': '相册', en: 'Album' },
    saveBtn: { 'zh-HK': '存檔', 'zh-CN': '存档', en: 'Save' },
    controlsHint: {
      'zh-HK': 'WASD 漫步 · Shift 奔跑 · Space 跳躍 · E 坐下/起身 · 拖曳環視 · V 視角 · C 影相 · H 淨畫面 · M 地圖',
      'zh-CN': 'WASD 漫步 · Shift 奔跑 · Space 跳跃 · E 坐下/起身 · 拖动环视 · V 视角 · C 拍照 · H 隐藏界面 · M 地图',
      en: 'WASD Walk · Shift Run · Space Jump · E Sit/Stand · Drag Look · V View · C Capture · H Clean · M Map',
    },
    viewModes: {
      third: { 'zh-HK': '第三人稱跟隨', 'zh-CN': '第三人称跟随', en: '3rd Person' },
      first: { 'zh-HK': '第一人稱取景器', 'zh-CN': '第一人称取景器', en: '1st Person Film' },
      cinematic: { 'zh-HK': '電影廣角巡航', 'zh-CN': '电影广角巡航', en: 'Cinematic Wide' },
    },
    lookingNorth: {
      'zh-HK': '正北 · 維多利亞港與九龍 ICC 天際線',
      'zh-CN': '正北 · 维多利亚港与九龙 ICC 天际线',
      en: 'North · Victoria Harbour & Kowloon ICC Skyline',
    },
    photoTaken: { 'zh-HK': '已留住呢一格光影（存入相簿）', 'zh-CN': '已留住这一格光影（存入相册）', en: 'Frame captured to Film Album' },
    liveHKTime: { 'zh-HK': '實時香港', 'zh-CN': '实时香港', en: 'Live HKT' },
    sunrise: { 'zh-HK': '今日日出', 'zh-CN': '今日日出', en: 'Sunrise' },
    sunset: { 'zh-HK': '今日日落', 'zh-CN': '今日日落', en: 'Sunset' },
    teleported: { 'zh-HK': '已步至街區座標', 'zh-CN': '已步至街区坐标', en: 'Arrived at' },
  },
  seasons: {
    spring: { 'zh-HK': '春 · 回南霧', 'zh-CN': '春 · 回南雾', en: 'Spring' },
    summer: { 'zh-HK': '夏 · 盛夏港', 'zh-CN': '夏 · 盛夏港', en: 'Summer' },
    autumn: { 'zh-HK': '秋 · 秋高晴', 'zh-CN': '秋 · 秋高晴', en: 'Autumn' },
    winter: { 'zh-HK': '冬 · 十二月', 'zh-CN': '冬 · 十二月', en: 'Winter' },
  },
  timeOfDay: {
    afternoon: { 'zh-HK': '15:30 午後斜陽', 'zh-CN': '15:30 午后斜阳', en: '15:30 Afternoon' },
    sunset: { 'zh-HK': '日落黃昏', 'zh-CN': '日落黄昏', en: 'Sunset' },
    night: { 'zh-HK': '20:30 霓虹入夜', 'zh-CN': '20:30 霓虹入夜', en: '20:30 Neon Night' },
    midnight: { 'zh-HK': '01:00 深夜霧燈', 'zh-CN': '01:00 深夜雾灯', en: '01:00 Midnight' },
    dawn: { 'zh-HK': '破曉日出', 'zh-CN': '破晓日出', en: 'Sunrise' },
  },
  weather: {
    clear: { 'zh-HK': '晴朗', 'zh-CN': '晴朗', en: 'Clear' },
    mist: { 'zh-HK': '海霧', 'zh-CN': '海雾', en: 'Mist' },
    rain: { 'zh-HK': '細雨', 'zh-CN': '细雨', en: 'Light Rain' },
    overcast: { 'zh-HK': '陰天', 'zh-CN': '阴天', en: 'Cloudy' },
    damp: { 'zh-HK': '雨後', 'zh-CN': '雨后', en: 'After rain' },
    storm: { 'zh-HK': '驟雨', 'zh-CN': '暴雨', en: 'Heavy Rain' },
  },
  map: {
    tabDistrict: { 'zh-HK': '01 當前街區平面圖', 'zh-CN': '01 当前街区平面图', en: '01 District Street Map' },
    tabHongKong: { 'zh-HK': '02 香港全境實景圖', 'zh-CN': '02 香港全境实景图', en: '02 Hong Kong Atlas' },
    districtTitle: { 'zh-HK': '中環藝文海傍 · 建築平面圖', 'zh-CN': '中环艺文海傍 · 建筑平面图', en: 'Central Waterfront · Architectural Street Plan' },
    districtSubtitle: {
      'zh-HK': '點擊地圖上任何地標即可瞬移踩點 · 實景對應 IFC、中銀大廈、舊郵政總局與對岸九龍 ICC',
      'zh-CN': '点击地图上任意地标即可瞬移踩点 · 实景对应 IFC、中银大厦、旧邮政总局与对岸九龙 ICC',
      en: 'Click any landmark to move there immediately · Real alignment with IFC, BOC Tower, Old Post Office & Kowloon ICC',
    },
    jumpHere: { 'zh-HK': '前往此地標', 'zh-CN': '前往此地标', en: 'Go to Landmark' },
    title: { 'zh-HK': '香港實景地理導航圖', 'zh-CN': '香港实景地理导航图', en: 'Hong Kong Real-Geography Atlas' },
    subtitle: {
      'zh-HK': '北九龍 · 中維港 · 南港島 · 西大嶼山 — 揀一個片區，搭交通工具過區',
      'zh-CN': '北九龙 · 中维港 · 南港岛 · 西大屿山 — 选一个片区，乘交通工具过渡',
      en: 'Kowloon North · Victoria Harbour · HK Island South · Lantau West — Select a district to travel',
    },
    currentHere: { 'zh-HK': '目前身處', 'zh-CN': '当前身处', en: 'Current Location' },
    renderedFull: { 'zh-HK': '3D 精雕實景已開放', 'zh-CN': '3D 精雕实景已开放', en: 'Full 3D District Live' },
    renderedPreview: { 'zh-HK': '微縮前哨站已開放（主體擴建中）', 'zh-CN': '微缩前哨站已开放（主体扩建中）', en: 'Outpost Live (Expanding)' },
    selectTransit: { 'zh-HK': '選擇過區交通方式', 'zh-CN': '选择过区交通方式', en: 'Select Transit Mode' },
    alreadyHere: { 'zh-HK': '你已經喺呢個片區入面', 'zh-CN': '你已经在这个片区之中', en: 'You are already in this district' },
    landmarks: { 'zh-HK': '核心地標', 'zh-CN': '核心地标', en: 'Key Landmarks' },
    scale: { 'zh-HK': '片區尺度', 'zh-CN': '片区尺度', en: 'District Scale' },
  },
  transit: {
    mtr: { 'zh-HK': '港鐵過海線', 'zh-CN': '港铁过海线', en: 'MTR Cross-Harbour' },
    taxi: { 'zh-HK': '夜間紅的士', 'zh-CN': '夜间红的士', en: 'Red HK Taxi' },
    ferry: { 'zh-HK': '天星小輪', 'zh-CN': '天星小轮', en: 'Star Ferry' },
    tram: { 'zh-HK': '叮叮車 / 落日飛車', 'zh-CN': '叮叮车 / 落日飞车', en: 'Ding-Ding Tram' },
    flight: { 'zh-HK': '機場快線 / 國際航班', 'zh-CN': '机场快线 / 国际航班', en: 'Airport Express / Flight' },
    nextStop: { 'zh-HK': '下一站', 'zh-CN': '下一站', en: 'Next Destination' },
  },
  album: {
    title: { 'zh-HK': '菲林相簿 · 已顯影底片', 'zh-CN': '菲林相册 · 已显影底片', en: 'Film Roll Album' },
    empty: { 'zh-HK': '仲未撳過快門。喺街度按 C 鍵影低屬於你嘅香港瞬間。', 'zh-CN': '还未按下快门。在街上按 C 键拍下属于你的香港瞬间。', en: 'No frames yet. Press C while exploring to capture a Hong Kong frame.' },
    download: { 'zh-HK': '下載底片', 'zh-CN': '下载底片', en: 'Download Frame' },
  },
} as const;

export function t(obj: LocalizedText, lang: Language): string {
  return obj[lang];
}
