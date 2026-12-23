import { CENTRAL_BUILDINGS, CENTRAL_ROADS, RealBuilding } from './realCentralGIS';
import { Language } from '../i18n/translations';

/**
 * Traditional / Simplified / English normalization & alias table for Central Hong Kong search (Task A04).
 */
const SIMPLIFIED_TO_TRADITIONAL: [RegExp, string][] = [
  [/汇丰|匯豐/g, '滙豐'],
  [/中环/g, '中環'],
  [/兰桂坊/g, '蘭桂坊'],
  [/摩天轮/g, '摩天輪'],
  [/码头/g, '碼頭'],
  [/毕打/g, '畢打'],
  [/德辅/g, '德輔'],
  [/博物馆/g, '博物館'],
  [/国际金融中心|国金/g, '國際金融中心'],
  [/中银/g, '中銀'],
  [/广场|廣塲/g, '廣場'],
  [/大厦/g, '大廈'],
  [/银行/g, '銀行'],
  [/邮政总局|邮局/g, '郵政總局'],
  [/终审法院/g, '終審法院'],
  [/长江集团中心|长江中心/g, '長江集團中心'],
  [/交易广场/g, '交易廣場'],
  [/历山/g, '歷山'],
  [/力宝/g, '力寶'],
  [/恒生/g, '恒生'],
  [/会德丰/g, '會德豐'],
  [/华人行/g, '華人行'],
  [/娱乐行/g, '娛樂行'],
  [/遮打花园/g, '遮打花園'],
  [/皇后像广场/g, '皇后像廣場'],
  [/香港站/g, '香港站'],
  [/天星小轮/g, '天星小輪'],
  [/铜锣湾/g, '銅鑼灣'],
  [/尖沙咀/g, '尖沙咀'],
  [/红磡|红馆/g, '紅磡'],
  [/赤腊角|赤鱲角/g, '赤鱲角'],
  [/东京/g, '東京'],
];

/** Common short aliases mapped to canonical searchable terms (merged TC/SC/EN). */
const BUILDING_ALIAS_GROUPS: { match: RegExp; canonical: string }[] = [
  { match: /\bifc\b|two ifc|one ifc|国金|國金/i, canonical: '國際金融中心 international finance centre' },
  { match: /\bboc\b|中银|中銀/i, canonical: '中銀大廈 bank of china tower' },
  { match: /\bhsbc\b|汇丰|匯豐|滙豐/i, canonical: '滙豐總行大廈 hsbc main building' },
  { match: /\blfk\b|兰桂坊|蘭桂坊/i, canonical: '蘭桂坊 lan kwai fong' },
  { match: /\bgpo\b|邮局|郵局|邮政|郵政/i, canonical: '郵政總局 general post office' },
  { match: /\bjardine\b|怡和/i, canonical: '怡和大廈 jardine house' },
  { match: /\blandmark\b|置地/i, canonical: '置地廣場 landmark' },
  { match: /\bexchange square\b|交易广场|交易廣場/i, canonical: '交易廣場 exchange square' },
  { match: /\blippo\b|力宝|力寶/i, canonical: '力寶中心 lippo centre' },
  { match: /\bckc\b|长江|長江/i, canonical: '長江集團中心 cheung kong center' },
  { match: /\bcfa\b|终审|終審/i, canonical: '終審法院 court of final appeal' },
  { match: /\baia\b|友邦/i, canonical: '友邦金融中心 aia central' },
  { match: /\bccb\b|建行|建设银行|建設銀行/i, canonical: '中國建設銀行大廈 ccb tower' },
  { match: /\bicbc\b|工行|工商银行|工商銀行/i, canonical: '中國工商銀行大廈 icbc tower' },
  { match: /\bstar ferry\b|天星|七号码头|七號碼頭/i, canonical: '天星碼頭 star ferry pier 7' },
];

export function normalizeHKText(input: string): string {
  let out = input.trim().toLowerCase();
  for (const [pattern, replacement] of SIMPLIFIED_TO_TRADITIONAL) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Expand a building's searchable corpus with merged TC/SC/EN aliases. */
export function buildBuildingSearchCorpus(b: RealBuilding): string {
  const base = normalizeHKText(`${b.zh} ${b.en}`);
  if (!base) return '';
  const extras: string[] = [];
  for (const grp of BUILDING_ALIAS_GROUPS) {
    if (grp.match.test(base) || grp.match.test(`${b.zh} ${b.en}`)) {
      extras.push(normalizeHKText(grp.canonical));
    }
  }
  return extras.length > 0 ? `${base} ${extras.join(' ')}` : base;
}

/** Expand user search query aliases so typing "IFC" or "国金" matches Two/One IFC seamlessly. */
export function matchesNormalizedQuery(corpus: string, rawQuery: string): boolean {
  const q = normalizeHKText(rawQuery);
  if (!q || !corpus) return false;
  if (corpus.includes(q)) return true;
  for (const grp of BUILDING_ALIAS_GROUPS) {
    if (grp.match.test(rawQuery) || grp.match.test(q)) {
      const tokens = normalizeHKText(grp.canonical).split(/\s+/);
      if (tokens.some((tok) => tok.length >= 2 && corpus.includes(tok))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Returns the reliable verified name of a building, or null if unnamed.
 * NEVER invents a fallback name like "中環建築" or "Central Building" (Task A04).
 */
export function getReliableBuildingName(b: RealBuilding, lang: Language): string | null {
  const zh = b.zh.trim();
  const en = b.en.trim();
  if (!zh && !en) return null;
  return lang === 'en' ? en || zh : zh || en;
}

function findNearestStreetHint(x: number, z: number): { zh: string; en: string } | null {
  let bestDistSq = 95 * 95;
  let best: { zh: string; en: string } | null = null;
  for (const r of CENTRAL_ROADS) {
    if (!r.zh && !r.en) continue;
    for (const [rx, rz] of r.pts) {
      const dx = rx - x;
      const dz = rz - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = { zh: r.zh, en: r.en };
      }
    }
  }
  return best;
}

export interface UnnamedBuildingAuditItem {
  osmId: number;
  cx: number;
  cz: number;
  heightMeters: number;
  areaSqm: number;
  style: RealBuilding['style'];
  nearestStreetZh: string;
  nearestStreetEn: string;
  status: 'pending_name_audit';
}

/**
 * Structured audit queue of all unnamed Central OSM buildings (Task A04).
 * Unnamed footprints render as outlines only (no fabricated labels) until verified in Feishu 《中环逐栋》.
 */
export const UNNAMED_BUILDING_AUDIT_QUEUE: UnnamedBuildingAuditItem[] = CENTRAL_BUILDINGS.filter(
  (b) => !b.zh.trim() && !b.en.trim()
).map((b) => {
  const street = findNearestStreetHint(b.cx, b.cz);
  return {
    osmId: b.id,
    cx: b.cx,
    cz: b.cz,
    heightMeters: Math.round(b.h * 10) / 10,
    areaSqm: Math.round(b.area),
    style: b.style,
    nearestStreetZh: street?.zh || '',
    nearestStreetEn: street?.en || '',
    status: 'pending_name_audit',
  };
});

const UNNAMED_BY_ID = new Map<number, UnnamedBuildingAuditItem>(
  UNNAMED_BUILDING_AUDIT_QUEUE.map((item) => [item.osmId, item])
);

export function getUnnamedBuildingAuditInfo(osmId: number): UnnamedBuildingAuditItem | undefined {
  return UNNAMED_BY_ID.get(osmId);
}
