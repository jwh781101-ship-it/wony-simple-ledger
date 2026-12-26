// 워니 간편장부 — 순수 로직(집계·추천·엑셀 행 생성 등). UI·브라우저 저장소와 분리해 테스트 가능하게 유지.

export const APP_NAME = '워니 간편장부';

export const BIZ = Object.freeze({
  name: '워니메이커스',
  ceo: '정원희',
  regNo: '414-05-69130',
  openDate: '2026-12-01',
  taxType: '일반과세자',
});

export const TYPES = ['수입', '비용', '고정자산'];
export const METHODS = ['사업용 신용카드', '사업용 계좌', '개인 카드', '현금'];

export const INCOME_ACCOUNTS = ['매출', '기타수입'];

export const EXPENSE_ACCOUNTS = [
  '지급수수료(AI·서버)',
  '도메인·소프트웨어',
  '광고선전비',
  '소모품비',
  '세금과공과',
  '여비교통비',
  '통신비',
  '임차료',
  '수도광열비',
  '교육훈련비',
  '비품·장비(고정자산)',
  '기타경비',
];

export const ACCOUNT_COLORS = [
  '#0f766e', '#1d4ed8', '#c2410c', '#7c3aed', '#be123c',
  '#047857', '#0369a1', '#a16207', '#6d28d9', '#b45309',
  '#0e7490', '#64748b',
];

export function accountsForType(type, extraAccounts = []) {
  const base = type === '수입' ? INCOME_ACCOUNTS : EXPENSE_ACCOUNTS;
  const merged = [...base];
  for (const a of extraAccounts) {
    if (a && !merged.includes(a)) merged.push(a);
  }
  return merged;
}

// ---------- 숫자 ----------

export function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (v == null) return 0;
  let s = String(v).trim();
  if (!s) return 0;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[₩원,\s]/g, '').replace(/^(US\$|\$|USD)/i, '');
  const n = Number.parseFloat(s);
  if (!Number.isFinite(n)) return 0;
  return neg ? -n : n;
}

/** 셀 값에서 금액만 엄격하게 꺼낸다. 숫자가 아니면 null. */
export function parseAmountStrict(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v == null) return null;
  let s = String(v).trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[₩원,\s]/g, '').replace(/^(US\$|\$|USD)/i, '');
  if (!/^[-+]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number.parseFloat(s);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}

export function roundWon(n) {
  return Math.round(Number(n) || 0);
}

export function formatNumber(n) {
  const v = Math.round(Number(n) || 0);
  return v.toLocaleString('ko-KR');
}

export function formatWon(n) {
  const v = Math.round(Number(n) || 0);
  return `${v < 0 ? '-' : ''}${Math.abs(v).toLocaleString('ko-KR')}원`;
}

export function vatFromSupply(supply) {
  return Math.round((Number(supply) || 0) * 0.1);
}

/** 부가세 포함 총액을 공급가액과 부가세(10/110)로 나눈다. */
export function splitTotal(total) {
  const t = Math.round(Number(total) || 0);
  const vat = Math.round(t / 11);
  return { supply: t - vat, vat };
}

// ---------- 날짜 ----------

export function todayISO(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isoFromYMD(y, m, d) {
  if (!(y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function isValidISODate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoFromYMD(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10)) !== null;
}

/**
 * 엑셀 셀 값(날짜 문자열·엑셀 일련번호·Date)을 YYYY-MM-DD로 바꾼다.
 * 실패하면 null.
 */
export function parseFlexibleDate(value, fallbackYear = new Date().getFullYear()) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return isoFromYMD(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === 'number') {
    // 엑셀 일련번호(1900 체계). 1955~2100년대만 허용.
    if (value > 20000 && value < 80000) {
      const dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000);
      return isoFromYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
    return null;
  }
  const s = String(value).trim();
  if (!s) return null;

  // 2026-12-05 13:22:00 / 2026.12.05 / 2026/12/05 / 2026년 12월 5일
  let m = s.match(/(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (m) return isoFromYMD(+m[1], +m[2], +m[3]);

  // 20261205
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return isoFromYMD(+m[1], +m[2], +m[3]);

  // 12/05, 12.05, 12-05 (연도 없음 → fallbackYear)
  m = s.match(/^(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/);
  if (m) return isoFromYMD(+fallbackYear, +m[1], +m[2]);

  // 12월 5일
  m = s.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일$/);
  if (m) return isoFromYMD(+fallbackYear, +m[1], +m[2]);

  return null;
}

// ---------- 자동 계정과목 추천 ----------

export const ACCOUNT_RULES = [
  {
    key: 'ai-server',
    account: '지급수수료(AI·서버)',
    overseas: true,
    keywords: [
      'OPENAI', 'CHATGPT', 'ANTHROPIC', 'CLAUDE', 'GEMINI', 'GOOGLE', 'RAILWAY',
      'VERCEL', 'SUPABASE', 'GITHUB', 'CLOUDFLARE', 'CURSOR',
    ],
  },
  { key: 'domain-domestic', account: '도메인·소프트웨어', overseas: false, keywords: ['GABIA', '가비아'] },
  { key: 'domain-overseas', account: '도메인·소프트웨어', overseas: true, keywords: ['NAMECHEAP', 'GODADDY', 'HOSTINGER', 'NAME.COM'] },
  { key: 'tax', account: '세금과공과', overseas: false, keywords: ['위택스', '등록면허세', '지방세', '취득세', '국세', '부가세', '세무서', '홈택스'] },
  { key: 'ad', account: '광고선전비', overseas: false, keywords: ['META', 'FACEBOOK', 'INSTAGRAM', 'THREADS', 'TIKTOK', '네이버광고', '네이버검색', '카카오광고'] },
  { key: 'travel', account: '여비교통비', overseas: false, keywords: ['카카오T', '카카오 T', '택시', 'KTX', 'SRT', '코레일', '주유', 'S-OIL', 'GS칼텍스', '하이패스', '주차', '공항버스'] },
  { key: 'telecom', account: '통신비', overseas: false, keywords: ['SKT', 'KT', 'LG U+', 'LGU+', '유플러스', 'SK브로드밴드', '통신', '휴대폰', '인터넷'] },
  { key: 'supplies', account: '소모품비', overseas: false, keywords: ['쿠팡', '다이소', '문구', '오피스', '네이버쇼핑', '알리익스프레스', 'TEMU'] },
  { key: 'rent', account: '임차료', overseas: false, keywords: ['월세', '임대료', '공유오피스', '스파크플러스'] },
  { key: 'utility', account: '수도광열비', overseas: false, keywords: ['한국전력', '전기요금', '도시가스', '수도요금'] },
  { key: 'education', account: '교육훈련비', overseas: false, keywords: ['도서', '교보문고', '예스24', '알라딘', '강의', '클래스101', 'UDEMY'] },
];

function matchesKeyword(text, keyword) {
  const kw = String(keyword).toUpperCase();
  // ASCII 키워드는 단어 경계로 검사해 'KT'가 'KTX'에 걸리지 않게 한다.
  if (/[A-Z]/.test(kw) && /^[A-Z0-9 .+()_\-&]+$/.test(kw)) {
    const esc = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^A-Z0-9])${esc}([^A-Z0-9]|$)`).test(text);
  }
  return text.includes(kw);
}

/** 거래처·적요 문자열에서 계정과목과 해외결제 여부를 추천한다. */
export function suggestFromText(vendor = '', description = '') {
  const text = `${String(vendor || '')} ${String(description || '')}`.toUpperCase();
  for (const rule of ACCOUNT_RULES) {
    for (const kw of rule.keywords) {
      if (matchesKeyword(text, kw)) {
        return { account: rule.account, overseas: !!rule.overseas, matched: kw, rule: rule.key };
      }
    }
  }
  return { account: '기타경비', overseas: false, matched: null, rule: null };
}

// ---------- 원희 님 맞춤 체크 배지 ----------

/** 개인 카드 + 국내결제 + 비용 → 연말정산 간소화 제외 필요 */
export function needsPersonalCardWarning(t) {
  return t && t.type === '비용' && t.method === '개인 카드' && !t.overseas;
}

/** 부가세 매입세액 공제 대상: 비용·고정자산 중 해외결제·개인카드가 아닌 매입분 */
export function isVatDeductible(t) {
  return (
    !!t &&
    (t.type === '비용' || t.type === '고정자산') &&
    !t.overseas &&
    t.method !== '개인 카드' &&
    (Number(t.vat) || 0) !== 0
  );
}

export function getBadges(t) {
  const badges = [];
  if (t && t.overseas) {
    badges.push({
      kind: 'overseas',
      text: '연말정산 카드공제 비대상(중복 걱정 없음) · 부가세 매입공제 제외',
    });
  }
  if (needsPersonalCardWarning(t)) {
    badges.push({
      kind: 'personal',
      text: '⚠️ 연말정산 간소화에서 제외 필요(이중공제 방지)',
    });
  }
  return badges;
}

// ---------- 취재·소명 증빙 · 안분 ----------

export const RATIO_PRESETS = [100, 50, 33, 0];

export const EVIDENCE_FILTERS = [
  { key: 'all', label: '전체' },
  { key: 'evidence', label: '증빙 첨부' },
  { key: 'apportioned', label: '안분 적용' },
];

/** 업무 안분 비율(0~100%). 값이 없으면 100(전액 인정). */
export function clampRatio(v) {
  if (v === '' || v == null) return 100;
  const n = Number(v);
  if (!Number.isFinite(n)) return 100;
  return Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
}

/** 증빙 URL을 정리한다. 스킴이 없고 도메인처럼 보이면 https://를 붙인다. */
export function normalizeEvidenceUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^(www\.)?[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(s)) return `https://${s}`;
  return s;
}

export function isHttpUrl(s) {
  try {
    const u = new URL(String(s ?? '').trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function urlHost(s) {
  try {
    return new URL(String(s ?? '').trim()).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** 수입 거래는 안분 대상이 아니므로 100%로 본다. */
export function getBusinessRatio(t) {
  if (!t || t.type === '수입') return 100;
  return clampRatio(t.businessRatio);
}

/**
 * 원 결제 금액과 안분(업무비율) 반영 인정 금액을 함께 계산한다.
 * - ratio 100% 이면 모든 값이 원래 금액과 동일하다.
 * - recognized supply/vat/total = Math.round(원금 × 비율 / 100)
 */
export function recognizedAmounts(t) {
  const ratio = getBusinessRatio(t);
  const supply = roundWon(t?.supply);
  const vat = roundWon(t?.vat);
  const originalTotal = t?.total != null ? roundWon(t.total) : supply + vat;
  const recSupply = ratio === 100 ? supply : Math.round((supply * ratio) / 100);
  const recVat = ratio === 100 ? vat : Math.round((vat * ratio) / 100);
  return {
    ratio,
    apportioned: ratio < 100,
    supply: recSupply,
    vat: recVat,
    total: recSupply + recVat,
    originalSupply: supply,
    originalVat: vat,
    originalTotal,
  };
}

export function hasEvidenceUrl(t) {
  return !!String(t?.evidenceUrl || '').trim();
}

export function hasEvidenceMemo(t) {
  return !!String(t?.evidenceMemo || '').trim();
}

export function hasEvidence(t) {
  return hasEvidenceUrl(t) || hasEvidenceMemo(t);
}

export function evidenceStatus(t) {
  const rec = recognizedAmounts(t);
  return {
    ...rec,
    hasUrl: hasEvidenceUrl(t),
    hasMemo: hasEvidenceMemo(t),
    hasEvidence: hasEvidence(t),
  };
}

/** 거래내역 소명 필터: 전체 / 증빙 첨부(URL 또는 취재 메모) / 안분 적용(<100%) */
export function matchesEvidenceFilter(t, filter) {
  if (filter === 'evidence') return hasEvidence(t);
  if (filter === 'apportioned') return getBusinessRatio(t) < 100;
  return true;
}

// ---------- 거래 정규화 ----------

export function newId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeTransaction(raw = {}) {
  const type = TYPES.includes(raw.type) ? raw.type : '비용';
  const method = METHODS.includes(raw.method) ? raw.method : '사업용 신용카드';
  const overseas = !!raw.overseas;
  let supply = roundWon(raw.supply);
  let vat = roundWon(raw.vat);
  // supply가 없고 total만 있으면 total에서 역산
  if (raw.supply == null && raw.total != null) {
    const t = roundWon(raw.total);
    if (overseas) {
      supply = t;
      vat = 0;
    } else {
      const s = splitTotal(t);
      supply = s.supply;
      vat = s.vat;
    }
  }
  if (overseas && vat !== 0 && raw.vatMode !== 'manual') vat = 0;
  const total = roundWon(supply + vat);
  return {
    id: raw.id || newId(),
    date: isValidISODate(raw.date) ? raw.date : todayISO(),
    type,
    vendor: String(raw.vendor || '').trim(),
    description: String(raw.description || '').trim(),
    method,
    account: String(raw.account || (type === '수입' ? '매출' : '기타경비')).trim(),
    supply,
    vat,
    total,
    overseas,
    vatMode: raw.vatMode === 'zero' || raw.vatMode === 'manual' ? raw.vatMode : 'auto',
    evidenceUrl: normalizeEvidenceUrl(raw.evidenceUrl),
    evidenceMemo: String(raw.evidenceMemo || '').trim(),
    businessRatio: type === '수입' ? 100 : clampRatio(raw.businessRatio),
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export function dedupeKey(t) {
  return `${t.date}|${t.type}|${String(t.vendor || '').trim().toUpperCase()}|${roundWon(t.total)}`;
}

// ---------- 집계 ----------

export function filterByYear(transactions, year) {
  const ys = String(year);
  return (transactions || []).filter((t) => String(t.date || '').slice(0, 4) === ys);
}

export function summarize(transactions, year) {
  const list = filterByYear(transactions, year);
  const incomes = list.filter((t) => t.type === '수입');
  const expenses = list.filter((t) => t.type === '비용');
  const assets = list.filter((t) => t.type === '고정자산');

  const sum = (arr, key) => arr.reduce((s, t) => s + (Number(t[key]) || 0), 0);
  // 비용·고정자산은 업무비율(businessRatio)을 반영한 인정 금액으로 집계한다. (100%면 원금과 동일)
  const sumRecognized = (arr, key) => arr.reduce((s, t) => s + recognizedAmounts(t)[key], 0);

  const income = sum(incomes, 'supply');
  const incomeVat = sum(incomes, 'vat');
  const incomeTotal = sum(incomes, 'total');
  const expense = sumRecognized(expenses, 'supply');
  const expenseVat = sumRecognized(expenses, 'vat');
  const expenseTotal = sumRecognized(expenses, 'total');
  const expenseOriginal = sum(expenses, 'supply');
  const expenseOriginalTotal = sum(expenses, 'total');
  const asset = sumRecognized(assets, 'supply');
  const assetVat = sumRecognized(assets, 'vat');
  const assetTotal = sumRecognized(assets, 'total');
  const assetOriginalTotal = sum(assets, 'total');

  const businessIncome = income - expense;
  const deductibleVat = list.filter(isVatDeductible).reduce((s, t) => s + recognizedAmounts(t).vat, 0);
  const salesVat = incomeVat;

  const monthly = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    income: 0,
    expense: 0,
    asset: 0,
  }));
  for (const t of list) {
    const m = Number(String(t.date || '').slice(5, 7));
    if (m >= 1 && m <= 12) {
      const row = monthly[m - 1];
      const v = recognizedAmounts(t).supply;
      if (t.type === '수입') row.income += v;
      else if (t.type === '비용') row.expense += v;
      else if (t.type === '고정자산') row.asset += v;
    }
  }

  const accountMap = new Map();
  for (const t of expenses) {
    const k = t.account || '기타경비';
    const cur = accountMap.get(k) || { account: k, amount: 0, vat: 0, count: 0 };
    const rec = recognizedAmounts(t);
    cur.amount += rec.supply;
    cur.vat += rec.vat;
    cur.count += 1;
    accountMap.set(k, cur);
  }
  const byAccount = [...accountMap.values()]
    .map((r) => ({ ...r, share: expense > 0 ? (r.amount / expense) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);

  const personalWarnings = list.filter(needsPersonalCardWarning).length;
  const overseasCount = list.filter((t) => t.overseas).length;
  const apportionedCount = list.filter((t) => t.type !== '수입' && recognizedAmounts(t).apportioned).length;
  const apportionedExpense = expenses.filter((t) => recognizedAmounts(t).apportioned).length;
  const evidenceUrlCount = list.filter(hasEvidenceUrl).length;
  const evidenceMemoCount = list.filter(hasEvidenceMemo).length;
  const evidencedCount = list.filter(hasEvidence).length;

  return {
    year: Number(year),
    list,
    counts: { total: list.length, income: incomes.length, expense: expenses.length, asset: assets.length },
    income,
    incomeVat,
    incomeTotal,
    expense,
    expenseVat,
    expenseTotal,
    expenseOriginal,
    expenseOriginalTotal,
    asset,
    assetVat,
    assetTotal,
    assetOriginalTotal,
    businessIncome,
    deductibleVat,
    salesVat,
    monthly,
    byAccount,
    personalWarnings,
    overseasCount,
    apportionedCount,
    apportionedExpense,
    evidenceUrlCount,
    evidenceMemoCount,
    evidencedCount,
  };
}

export function availableYears(transactions) {
  const set = new Set([2026, 2027]);
  for (const t of transactions || []) {
    const y = Number(String(t.date || '').slice(0, 4));
    if (y >= 2000 && y <= 2100) set.add(y);
  }
  return [...set].sort((a, b) => b - a);
}

// ---------- 샘플 데이터 ----------

export function sampleTransactions() {
  const base = '2026-12-01T09:00:00.000Z';
  const mk = (i, t) => ({
    createdAt: new Date(Date.parse(base) + i * 60000).toISOString(),
    vatMode: t.vat === 0 && !t.overseas ? 'zero' : (t.overseas ? 'zero' : 'auto'),
    ...t,
    total: roundWon((Number(t.supply) || 0) + (Number(t.vat) || 0)),
    id: `sample-${String(i + 1).padStart(2, '0')}`,
  });
  return [
    mk(0, { date: '2026-12-01', type: '수입', vendor: '구글 플레이 정산', description: '앱 판매 수입 (11월분)', method: '사업용 계좌', account: '매출', supply: 1800000, vat: 180000, overseas: false }),
    mk(1, { date: '2026-12-02', type: '비용', vendor: 'OPENAI', description: 'ChatGPT Plus · API 사용료', method: '사업용 신용카드', account: '지급수수료(AI·서버)', supply: 29700, vat: 0, overseas: true }),
    mk(2, { date: '2026-12-03', type: '비용', vendor: 'VERCEL', description: 'Vercel Pro 호스팅', method: '사업용 신용카드', account: '지급수수료(AI·서버)', supply: 29000, vat: 0, overseas: true }),
    mk(3, { date: '2026-12-04', type: '비용', vendor: 'GABIA', description: '도메인 갱신 (aitestu.com 등)', method: '사업용 신용카드', account: '도메인·소프트웨어', supply: 20000, vat: 2000, overseas: false }),
    mk(4, { date: '2026-12-05', type: '비용', vendor: 'ANTHROPIC', description: 'Claude Pro 구독', method: '사업용 신용카드', account: '지급수수료(AI·서버)', supply: 30000, vat: 0, overseas: true }),
    mk(5, { date: '2026-12-06', type: '비용', vendor: '위택스', description: '등록면허세 납부', method: '현금', account: '세금과공과', supply: 40500, vat: 0, overseas: false }),
    mk(6, { date: '2026-12-07', type: '비용', vendor: '쿠팡', description: '사무용품 (라벨지·박스)', method: '개인 카드', account: '소모품비', supply: 13636, vat: 1364, overseas: false }),
    mk(7, { date: '2026-12-08', type: '비용', vendor: '카카오T', description: '판교 미팅 왕복 택시', method: '사업용 신용카드', account: '여비교통비', supply: 12000, vat: 1200, overseas: false }),
    mk(8, { date: '2026-12-09', type: '비용', vendor: 'SKT', description: '휴대폰 요금 (업무용)', method: '사업용 신용카드', account: '통신비', supply: 50000, vat: 5000, overseas: false }),
    mk(9, { date: '2026-12-10', type: '비용', vendor: 'META', description: '인스타그램 광고', method: '사업용 신용카드', account: '광고선전비', supply: 45455, vat: 4545, overseas: false }),
    mk(10, { date: '2026-12-11', type: '비용', vendor: 'SUPABASE', description: 'Pro 플랜 (나이스타 DB)', method: '사업용 신용카드', account: '지급수수료(AI·서버)', supply: 36000, vat: 0, overseas: true }),
    mk(11, { date: '2026-12-12', type: '비용', vendor: 'GEMINI', description: 'Gemini API 크레딧 충전', method: '사업용 신용카드', account: '지급수수료(AI·서버)', supply: 27000, vat: 0, overseas: true }),
    mk(12, { date: '2026-12-13', type: '고정자산', vendor: '애플 스토어', description: '맥북 에어 (업무용)', method: '사업용 신용카드', account: '비품·장비(고정자산)', supply: 1200000, vat: 120000, overseas: false }),
    mk(13, { date: '2026-12-15', type: '수입', vendor: '구글 플레이 정산', description: '앱 판매 수입 (12월 중순)', method: '사업용 계좌', account: '매출', supply: 950000, vat: 95000, overseas: false }),
    mk(14, { date: '2026-12-16', type: '비용', vendor: 'GITHUB', description: 'GitHub Copilot', method: '사업용 신용카드', account: '지급수수료(AI·서버)', supply: 15000, vat: 0, overseas: true }),
  ];
}

// ---------- 엑셀/CSV 업로드: 헤더·컬럼 추론 ----------

const HEADER_KEYWORDS = /(일자|날짜|거래일|이용일|승인일|거래일시|일시|가맹점|상호|이용처|사용처|거래처|적요|내용|금액|출금|입금|부가세|부가가치세|합계|결제|승인|카드|은행|계좌|DATE|AMOUNT|VENDOR)/;

function cellText(v) {
  if (v == null) return '';
  if (v instanceof Date) return todayISO(v);
  return String(v).trim();
}

export function findHeaderRow(matrix) {
  let bestIndex = 0;
  let bestScore = 0;
  const limit = Math.min(matrix.length, 25);
  for (let i = 0; i < limit; i++) {
    const row = matrix[i] || [];
    const cells = row.map(cellText).filter(Boolean);
    let hits = 0;
    for (const c of cells) {
      if (HEADER_KEYWORDS.test(c.toUpperCase())) hits += 1;
    }
    // 헤더답게 텍스트 셀이 2개 이상이고 키워드가 2개 이상이면 후보
    const score = hits * 10 + Math.min(cells.length, 12);
    if (hits >= 2 && cells.length >= 2 && score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function normHeader(h) {
  return String(h ?? '').replace(/\s+/g, '').toUpperCase();
}

function pickColumn(headers, patterns, used) {
  for (const p of patterns) {
    for (let i = 0; i < headers.length; i++) {
      if (used.has(i)) continue;
      if (p.test(normHeader(headers[i]))) {
        used.add(i);
        return i;
      }
    }
  }
  return -1;
}

/**
 * 헤더 행과 데이터로 날짜·거래처·내용·금액·입금·부가세·결제수단 컬럼을 추정한다.
 * 반환: 각 컬럼 인덱스(없으면 -1)
 */
export function inferColumns(headers, dataRows = []) {
  const h = Array.isArray(headers) ? headers : [];
  const used = new Set();
  const result = { date: -1, vendor: -1, description: -1, deposit: -1, vat: -1, amount: -1, method: -1 };

  result.date = pickColumn(h, [/거래일시/, /거래일자?/, /이용일자?/, /승인일자?/, /일자/, /날짜/, /일시/, /^DATE$/], used);
  result.vendor = pickColumn(h, [/가맹점명?/, /이용처/, /사용처/, /거래처/, /상호/, /수취인/, /예금주/, /VENDOR/, /MERCHANT/], used);
  result.description = pickColumn(h, [/적요/, /거래내용/, /사용내역/, /이용내역/, /내용/, /품목/, /비고/, /메모/, /DESCRIPTION/], used);
  result.deposit = pickColumn(h, [/입금액?/, /DEPOSIT/], used);
  result.vat = pickColumn(h, [/부가가?치?세/, /세액/, /VAT/], used);
  result.amount = pickColumn(h, [/승인금액/, /결제금액/, /이용금액/, /사용금액/, /거래금액/, /출금액?/, /지출/, /청구금액/, /합계/, /금액/, /AMOUNT/], used);
  result.method = pickColumn(h, [/결제수단/, /결제방법/, /카드종류/, /카드명/], used);

  // 데이터 기반 보정
  const sample = (dataRows || []).slice(0, 30);
  if (result.date < 0 && sample.length) {
    let best = { idx: -1, count: 0 };
    for (let c = 0; c < h.length; c++) {
      if (used.has(c)) continue;
      let cnt = 0;
      for (const row of sample) if (parseFlexibleDate(row?.[c])) cnt += 1;
      if (cnt > best.count && cnt >= Math.max(1, Math.floor(sample.length * 0.5))) best = { idx: c, count: cnt };
    }
    if (best.idx >= 0) {
      result.date = best.idx;
      used.add(best.idx);
    }
  }
  if (result.amount < 0 && result.deposit < 0 && sample.length) {
    let best = { idx: -1, count: 0 };
    for (let c = 0; c < h.length; c++) {
      if (used.has(c) || c === result.date) continue;
      let cnt = 0;
      for (const row of sample) if (parseAmountStrict(row?.[c]) != null) cnt += 1;
      if (cnt > best.count) best = { idx: c, count: cnt };
    }
    if (best.idx >= 0 && best.count >= Math.max(1, Math.floor(sample.length * 0.5))) {
      result.amount = best.idx;
      used.add(best.idx);
    }
  }
  if (result.vendor < 0 && result.description >= 0) {
    result.vendor = result.description;
    result.description = -1;
  }
  return result;
}

export function normalizeMethodText(v) {
  const s = String(v || '').replace(/\s+/g, '');
  if (!s) return null;
  if (s.includes('개인') && s.includes('카드')) return '개인 카드';
  if (s.includes('현금')) return '현금';
  if (s.includes('사업') && (s.includes('계좌') || s.includes('은행') || s.includes('이체'))) return '사업용 계좌';
  if (s.includes('체크') || s.includes('신용') || s.includes('카드')) return '사업용 신용카드';
  if (s.includes('계좌') || s.includes('은행') || s.includes('이체')) return '사업용 계좌';
  return METHODS.includes(s) ? s : null;
}

/**
 * 매핑된 컬럼으로 업로드 미리보기 행을 만든다.
 * rows: [{ key, include, date, vendor, description, type, method, account, total, supply, vat, overseas, vatMode, matchedRule }]
 */
export function buildImportRows(matrix, mapping, options = {}) {
  const headerIndex = options.headerIndex ?? findHeaderRow(matrix);
  const defaultType = TYPES.includes(options.defaultType) ? options.defaultType : '비용';
  const defaultMethod = METHODS.includes(options.defaultMethod) ? options.defaultMethod : '사업용 신용카드';
  const fallbackYear = options.defaultYear || new Date().getFullYear();
  const rows = [];
  let skipped = 0;

  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    if (row.every((c) => cellText(c) === '')) continue;

    const date = mapping.date >= 0 ? parseFlexibleDate(row[mapping.date], fallbackYear) : null;
    if (!date) {
      skipped += 1;
      continue;
    }

    const vendor = mapping.vendor >= 0 ? cellText(row[mapping.vendor]) : '';
    const description = mapping.description >= 0 ? cellText(row[mapping.description]) : '';
    const dep = mapping.deposit >= 0 ? parseAmountStrict(row[mapping.deposit]) : null;
    const amt = mapping.amount >= 0 ? parseAmountStrict(row[mapping.amount]) : null;

    let type = defaultType;
    let total = null;
    if (dep != null && dep > 0) {
      type = '수입';
      total = dep;
    } else if (amt != null && amt !== 0) {
      total = amt;
      if (total < 0) total = Math.abs(total); // 출금 표기가 음수인 은행 파일 보정
    } else if (dep != null && dep < 0) {
      total = Math.abs(dep);
    }
    if (total == null) {
      skipped += 1;
      continue;
    }
    if (!vendor && !description) {
      skipped += 1;
      continue;
    }

    const suggestion = suggestFromText(vendor, description);
    const account = type === '수입' ? '매출' : suggestion.account;
    const overseas = type === '수입' ? false : suggestion.overseas;

    const vatCell = mapping.vat >= 0 ? parseAmountStrict(row[mapping.vat]) : null;
    let vat;
    let supply;
    let vatMode;
    if (vatCell != null) {
      vat = Math.round(vatCell);
      supply = Math.round(total) - vat;
      vatMode = 'manual';
    } else if (overseas || account === '세금과공과') {
      vat = 0;
      supply = Math.round(total);
      vatMode = 'zero';
    } else {
      const s = splitTotal(total);
      supply = s.supply;
      vat = s.vat;
      vatMode = 'auto';
    }

    let method = defaultMethod;
    if (mapping.method >= 0) {
      method = normalizeMethodText(row[mapping.method]) || defaultMethod;
    }

    rows.push({
      key: `imp-${r}`,
      include: true,
      date,
      vendor: vendor || description,
      description: vendor && description && description !== vendor ? description : '',
      type,
      method,
      account,
      total: Math.round(total),
      supply,
      vat,
      overseas,
      vatMode,
      matchedRule: suggestion.matched || null,
    });
  }
  return { rows, skipped, headerIndex };
}

/** 미리보기 행의 총액을 바꿨을 때 공급가액·부가세를 다시 계산 */
export function recalcImportRow(row, total) {
  const t = Math.round(Number(total) || 0);
  if (row.overseas || row.vatMode === 'zero') return { ...row, total: t, supply: t, vat: 0, vatMode: 'zero' };
  const s = splitTotal(t);
  return { ...row, total: t, supply: s.supply, vat: s.vat, vatMode: 'auto' };
}

/** 미리보기 행의 부가세 모드를 바꾼다(자동 10% ↔ 0원 면세·해외). */
export function setImportRowVatMode(row, mode) {
  if (mode === 'zero') return { ...row, vat: 0, supply: row.total, vatMode: 'zero' };
  if (row.overseas) return { ...row, vat: 0, supply: row.total, vatMode: 'zero' };
  const s = splitTotal(row.total);
  return { ...row, vat: s.vat, supply: s.supply, vatMode: 'auto' };
}

// ---------- 국세청 간편장부 엑셀 행 ----------

export function buildLedgerSheet(transactions, year) {
  const list = filterByYear(transactions, year)
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  const aoa = [];
  aoa.push([`간편장부 (${year}년 귀속)`, '', '', '', '', '', '', '', '']);
  aoa.push([`상호: ${BIZ.name}`, '', '', `사업자등록번호: ${BIZ.regNo}`, '', '', `대표자: ${BIZ.ceo} · 개업일: ${BIZ.openDate}`, '', '']);
  aoa.push([]);
  aoa.push(['일자', '거래내용', '거래처', '수입', '', '비용', '', '고정자산', '비고']);
  aoa.push(['', '', '', '금액', '부가세', '금액', '부가세', '증감', '']);

  let tIncome = 0;
  let tIncomeVat = 0;
  let tExpense = 0;
  let tExpenseVat = 0;
  let tAsset = 0;

  for (const t of list) {
    const rec = recognizedAmounts(t);
    const notes = [`[${t.account || ''}]`, t.method || ''];
    if (t.overseas) notes.push('해외결제(연말정산 카드공제 비대상 · 부가세 매입공제 제외)');
    if (needsPersonalCardWarning(t)) notes.push('⚠️ 연말정산 간소화 제외 필요(이중공제 방지)');
    if (t.type === '고정자산' && (Number(t.vat) || 0) !== 0) notes.push(`부가세 ${formatWon(t.vat)}`);
    if (rec.apportioned) notes.push(`업무비율 ${rec.ratio}% 안분(원결제 ${formatWon(rec.originalTotal)} → 인정 ${formatWon(rec.total)})`);
    if (hasEvidenceUrl(t)) notes.push(`증빙 ${t.evidenceUrl}`);
    if (hasEvidenceMemo(t)) notes.push('취재메모 있음');
    const note = notes.filter(Boolean).join(' · ');
    const content = t.description || t.account || '';
    const supply = Number(t.supply) || 0;
    const vat = Number(t.vat) || 0;

    if (t.type === '수입') {
      aoa.push([t.date, content, t.vendor || '', supply, vat, '', '', '', note]);
      tIncome += supply;
      tIncomeVat += vat;
    } else if (t.type === '고정자산') {
      // 고정자산 증감 = 안분 반영 인정 취득액(업무비율 100%면 합계와 동일)
      const acq = rec.total;
      aoa.push([t.date, content, t.vendor || '', '', '', '', '', acq, note]);
      tAsset += acq;
    } else {
      // 비용 금액·부가세 = 안분 반영 인정 금액
      aoa.push([t.date, content, t.vendor || '', '', '', rec.supply, rec.vat, '', note]);
      tExpense += rec.supply;
      tExpenseVat += rec.vat;
    }
  }

  aoa.push(['합계', '', '', tIncome, tIncomeVat, tExpense, tExpenseVat, tAsset, `사업소득 ${formatWon(tIncome - tExpense)}`]);

  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 2 } },
    { s: { r: 1, c: 3 }, e: { r: 1, c: 5 } },
    { s: { r: 1, c: 6 }, e: { r: 1, c: 8 } },
    { s: { r: 3, c: 0 }, e: { r: 4, c: 0 } },
    { s: { r: 3, c: 1 }, e: { r: 4, c: 1 } },
    { s: { r: 3, c: 2 }, e: { r: 4, c: 2 } },
    { s: { r: 3, c: 3 }, e: { r: 3, c: 4 } },
    { s: { r: 3, c: 5 }, e: { r: 3, c: 6 } },
    { s: { r: 3, c: 7 }, e: { r: 4, c: 7 } },
    { s: { r: 3, c: 8 }, e: { r: 4, c: 8 } },
  ];

  const cols = [
    { wch: 12 }, { wch: 30 }, { wch: 22 }, { wch: 14 }, { wch: 12 },
    { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 56 },
  ];

  return { aoa, merges, cols };
}

export function buildSummarySheet(transactions, year) {
  const s = summarize(transactions, year);
  const list = s.list;

  const group = (type) => {
    const map = new Map();
    for (const t of list) {
      if (t.type !== type) continue;
      const k = t.account || '기타경비';
      const cur = map.get(k) || { account: k, count: 0, supply: 0, vat: 0, total: 0 };
      const rec = recognizedAmounts(t);
      cur.count += 1;
      cur.supply += rec.supply;
      cur.vat += rec.vat;
      cur.total += rec.total;
      map.set(k, cur);
    }
    return [...map.values()].sort((a, b) => b.supply - a.supply);
  };

  const incomeGroups = group('수입');
  const expenseGroups = group('비용');

  const aoa = [];
  aoa.push(['총수입금액 및 필요경비명세서 (계정과목별 합계)', '', '', '', '', '']);
  aoa.push([`${year}년 귀속 · ${BIZ.name}(${BIZ.regNo}) · 대표 ${BIZ.ceo} · ${BIZ.taxType}`, '', '', '', '', '']);
  aoa.push([]);
  aoa.push(['구분', '계정과목', '건수', '공급가액', '부가세', '합계']);

  for (const r of incomeGroups) aoa.push(['수입', r.account, r.count, r.supply, r.vat, r.total]);
  aoa.push(['수입 합계', '', s.counts.income, s.income, s.incomeVat, s.incomeTotal]);

  for (const r of expenseGroups) aoa.push(['필요경비', r.account, r.count, r.supply, r.vat, r.total]);
  aoa.push(['필요경비 합계', '', s.counts.expense, s.expense, s.expenseVat, s.expenseTotal]);

  aoa.push([]);
  const summaryTitleRow = aoa.length;
  aoa.push(['■ 신고 참고 요약', '', '', '']);
  aoa.push(['총수입금액 (공급가액)', s.income, '원']);
  aoa.push(['총 필요경비 (공급가액 · 안분 반영)', s.expense, '원']);
  aoa.push(['사업소득 (총수입 − 필요경비)', s.businessIncome, s.businessIncome < 0 ? '결손금' : '이익']);
  aoa.push(['부가세 공제 대상 매입세액 (안분 반영)', s.deductibleVat, '원']);
  aoa.push(['매출세액 (수입분 부가세)', s.salesVat, '원']);
  aoa.push(['고정자산 취득액 (참고·감가상각 대상)', s.assetTotal, '원']);
  aoa.push(['연말정산 간소화 제외 필요 (개인카드 국내결제)', s.personalWarnings, '건']);
  aoa.push(['원 결제 필요경비 (안분 전 공급가액)', s.expenseOriginal, '원']);
  aoa.push(['안분 적용 거래', s.apportionedCount, '건']);
  aoa.push(['증빙 URL 첨부 거래', s.evidenceUrlCount, '건']);
  aoa.push(['취재 메모 기록 거래', s.evidenceMemoCount, '건']);

  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } },
    { s: { r: summaryTitleRow, c: 0 }, e: { r: summaryTitleRow, c: 3 } },
  ];

  const cols = [{ wch: 34 }, { wch: 26 }, { wch: 8 }, { wch: 16 }, { wch: 14 }, { wch: 16 }];
  return { aoa, merges, cols };
}

// ---------- 취재·소명 증빙 / 안분 계산표 (해명자료 제출용) ----------

export const EVIDENCE_HEADERS = [
  '일자', '구분', '거래처', '내용', '계정과목', '결제수단',
  '업무비율(%)', '원결제액', '인정경비액', '인정공급가액', '인정부가세', '증빙URL', '취재메모',
];

/**
 * 해명자료 제출용 소명 대상 행: 비용·고정자산 전체 + 증빙(URL·메모)이 붙은 수입.
 * 금액: 원결제액 = 부가세 포함 총액, 인정경비액 = 업무비율 반영 총액.
 */
export function evidenceRows(transactions, year) {
  const list = filterByYear(transactions, year)
    .filter((t) => t.type !== '수입' || hasEvidence(t))
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  return list.map((t) => {
    const rec = recognizedAmounts(t);
    const isIncome = t.type === '수입';
    return {
      date: t.date,
      type: t.type,
      vendor: t.vendor || '',
      description: t.description || '',
      account: t.account || '',
      method: t.method || '',
      ratio: isIncome ? '' : rec.ratio,
      originalTotal: rec.originalTotal,
      recognizedTotal: isIncome ? '' : rec.total,
      recognizedSupply: isIncome ? '' : rec.supply,
      recognizedVat: isIncome ? '' : rec.vat,
      apportioned: rec.apportioned,
      evidenceUrl: t.evidenceUrl || '',
      evidenceMemo: t.evidenceMemo || '',
    };
  });
}

export function buildEvidenceSheet(transactions, year) {
  const rows = evidenceRows(transactions, year);
  const s = summarize(transactions, year);
  const aoa = [];
  aoa.push([`취재·소명 증빙 및 안분 계산표 (${year}년 귀속)`, '', '', '', '', '', '', '', '', '', '', '', '']);
  aoa.push([
    `상호: ${BIZ.name}`, '', '', `사업자등록번호: ${BIZ.regNo}`, '', `대표자: ${BIZ.ceo} · 개업일: ${BIZ.openDate}`, '', '', '', '', '', '', '',
  ]);
  aoa.push([
    `안분 적용 ${s.apportionedCount}건 · 증빙 URL ${s.evidenceUrlCount}건 · 취재 메모 ${s.evidenceMemoCount}건 · 인정경비액은 업무비율을 반영한 부가세 포함 금액 (간편장부 시트의 금액은 공급가액 기준 안분 반영)`, '', '', '', '', '', '', '', '', '', '', '', '',
  ]);
  aoa.push(EVIDENCE_HEADERS);

  let tOriginal = 0;
  let tRecognized = 0;
  let tSupply = 0;
  let tVat = 0;
  let apportionedRows = 0;

  for (const r of rows) {
    const isIncome = r.type === '수입';
    aoa.push([
      r.date, r.type, r.vendor, r.description, r.account, r.method,
      isIncome ? '' : r.ratio, r.originalTotal,
      isIncome ? '' : r.recognizedTotal,
      isIncome ? '' : r.recognizedSupply,
      isIncome ? '' : r.recognizedVat,
      r.evidenceUrl, r.evidenceMemo,
    ]);
    if (!isIncome) {
      tOriginal += r.originalTotal;
      tRecognized += r.recognizedTotal;
      tSupply += r.recognizedSupply;
      tVat += r.recognizedVat;
      if (r.apportioned) apportionedRows += 1;
    }
  }

  aoa.push(['합계', '', '', `비용·고정자산 ${rows.filter((r) => r.type !== '수입').length}건 (안분 ${apportionedRows}건)`, '', '', '', tOriginal, tRecognized, tSupply, tVat, '', '']);

  const merges = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 12 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
    { s: { r: 1, c: 4 }, e: { r: 1, c: 6 } },
    { s: { r: 1, c: 7 }, e: { r: 1, c: 12 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 12 } },
  ];

  const cols = [
    { wch: 12 }, { wch: 9 }, { wch: 20 }, { wch: 28 }, { wch: 20 }, { wch: 15 },
    { wch: 11 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 12 }, { wch: 44 }, { wch: 50 },
  ];

  return { aoa, merges, cols };
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 해명자료 제출용 취재일지·안분 계산표 CSV (Excel 한글 호환을 위해 BOM은 붙여 저장 시 추가) */
export function buildEvidenceCsv(transactions, year) {
  const rows = evidenceRows(transactions, year);
  const lines = [EVIDENCE_HEADERS];
  for (const r of rows) {
    const isIncome = r.type === '수입';
    lines.push([
      r.date, r.type, r.vendor, r.description, r.account, r.method,
      isIncome ? '' : r.ratio, r.originalTotal,
      isIncome ? '' : r.recognizedTotal,
      isIncome ? '' : r.recognizedSupply,
      isIncome ? '' : r.recognizedVat,
      r.evidenceUrl, r.evidenceMemo.replace(/\r?\n/g, ' '),
    ]);
  }
  return lines.map((cols) => cols.map(csvCell).join(',')).join('\r\n');
}
