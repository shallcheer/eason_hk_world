import type { InspectedLandmark } from '../store/gameStore';
import type { RealBuilding } from './realCentralGIS';

/**
 * Curated architectural metadata & photography framing tips for Central & Harbourfront landmarks (Task A08).
 * Sources: OpenStreetMap & Hong Kong Lands Department open building dataset (Task Q03).
 */
const CURATED_LANDMARKS: Record<number, Omit<InspectedLandmark, 'id' | 'heightMeters'>> = {
  25589595: {
    nameZh: '國際金融中心二期 (Two IFC)',
    nameEn: 'Two International Finance Centre',
    usage: '甲級寫字樓 / 金融地標',
    era: '2003 年落成（César Pelli）',
    source: 'OSM Way #25589595 · 香港地政總署 Building',
    photoTip: '從中環天星碼頭或民光街天橋以 35mm 仰拍，可收進完整塔冠與維港暮色。',
  },
  148554945: {
    nameZh: '國際金融中心一期 (One IFC)',
    nameEn: 'One International Finance Centre',
    usage: '甲級寫字樓 / 商場連廊',
    era: '1998 年落成',
    source: 'OSM Way #148554945 · 香港地政總署 Building',
    photoTip: '由交易廣場連廊北望，可將一期與二期構成雙塔縱深。',
  },
  295407347: {
    nameZh: '滙豐總行大廈',
    nameEn: 'HSBC Main Building',
    usage: '銀行總部 / 開放式地面大堂',
    era: '1985 年落成（Norman Foster）',
    source: 'OSM Way #295407347 · 香港地政總署 Building',
    photoTip: '從皇后像廣場南望，外露鋼結構桁架與夜燈極具港產電影質感。',
  },
  25604760: {
    nameZh: '中銀大廈',
    nameEn: 'Bank of China Tower',
    usage: '金融總部 / 幾何地標摩天樓',
    era: '1990 年落成（貝聿銘 I. M. Pei）',
    source: 'OSM Way #25604760 · 香港地政總署 Building',
    photoTip: '遮打花園或中環海濱長廊黃昏逆光位，三角玻璃幕牆線條最銳利。',
  },
  42293714: {
    nameZh: '怡和大廈',
    nameEn: 'Jardine House',
    usage: '甲級寫字樓 / 經典圓窗立面',
    era: '1973 年落成（曾為亞洲最高大廈）',
    source: 'OSM Way #42293714 · 香港地政總署 Building',
    photoTip: '干諾道中北側或七號碼頭回望，標誌性圓形舷窗在藍調時刻最醒目。',
  },
  1047782723: {
    nameZh: '郵政總局',
    nameEn: 'General Post Office',
    usage: '香港郵政總部（《十面埋伏》核心記憶點）',
    era: '1976 年啟用（康樂廣場二號）',
    source: 'OSM Way #1047782723 · 香港地政總署 Building',
    photoTip: '沿康樂廣場低機位平拍，可同時框進郵局立面與背後摩天樓群。',
  },
  42293414: {
    nameZh: '終審法院大樓',
    nameEn: 'The Court of Final Appeal',
    usage: '法定古蹟 / 新古典花崗岩建築',
    era: '1912 年落成（原最高法院）',
    source: 'OSM Way #42293414 · 香港地政總署 Building',
    photoTip: '皇后像廣場東側對稱中軸構圖，夜間暖色洗牆燈與拱廊層次極佳。',
  },
  42293794: {
    nameZh: '置地廣塲中庭',
    nameEn: 'LANDMARK ATRIUM',
    usage: '中環核心商場 / 步行連廊樞紐',
    era: '1980 年代落成',
    source: 'OSM Way #42293794 · 香港地政總署 Building',
    photoTip: '畢打街與德輔道中交界處，適合以叮叮車軌為前景構圖。',
  },
  42293731: {
    nameZh: '遮打大廈',
    nameEn: 'Chater House',
    usage: '甲級商廈 / 中環核心地標',
    era: '2002 年重建落成',
    source: 'OSM Way #42293731 · 香港地政總署 Building',
    photoTip: '站於畢打街口北望，可將街景、電軌與大廈連廊一次收入。',
  },
};

export const KOWLOON_ICC_LANDMARK: InspectedLandmark = {
  id: 'kowloon_icc',
  nameZh: '環球貿易廣場 (ICC)',
  nameEn: 'International Commerce Centre (ICC)',
  usage: '香港最高摩天大樓（西九龍天際線核心）',
  era: '2010 年落成（484m / 420m 結構主體）',
  source: 'OpenStreetMap Kowloon Skyline · 維港對岸實景基準',
  photoTip: '於中環七號或九號碼頭正北望海，日落後水面長倒影與 ICC 頂燈構成經典維港構圖。',
  heightMeters: 484,
};

export function buildLandmarkProfile(b: RealBuilding): InspectedLandmark | null {
  const curated = CURATED_LANDMARKS[b.id];
  if (curated) {
    return {
      id: `osm_${b.id}`,
      heightMeters: Math.round(b.h),
      ...curated,
    };
  }
  const zh = b.zh.trim();
  const en = b.en.trim();
  if (!zh && !en) return null; // Task A04: never fabricate names for unnamed buildings!
  const usageMap: Record<RealBuilding['style'], string> = {
    ifc: '國際金融商廈',
    boc: '金融總部地標',
    hsbc: '銀行總部地標',
    jardine: '經典商業大廈',
    glass_tower: '中環商辦大樓',
    commercial: '商業及沿街店舖樓宇',
    heritage: '歷史／公共建築',
    lowrise: '低層商業／裙樓建築',
    pier: '海濱碼頭設施',
  };
  return {
    id: `osm_${b.id}`,
    nameZh: zh || en,
    nameEn: en || zh,
    usage: usageMap[b.style],
    era: '中環現存實景樓宇（年代待逐棟補核）',
    source: `OSM Way #${b.id} · 香港地政總署 Building`,
    photoTip: '建議以 35mm 取景器沿街道透視線低角拍攝，善用雨後路面與霓虹反光。',
    heightMeters: Math.round(b.h),
  };
}
