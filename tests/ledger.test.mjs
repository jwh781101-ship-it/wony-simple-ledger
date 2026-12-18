import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  splitTotal, vatFromSupply, parseFlexibleDate, isValidISODate,
  suggestFromText, getBadges, needsPersonalCardWarning, isVatDeductible,
  summarize, sampleTransactions, filterByYear,
  findHeaderRow, inferColumns, buildImportRows, recalcImportRow, setImportRowVatMode,
  buildLedgerSheet, buildSummarySheet, normalizeTransaction, dedupeKey, accountsForType,
  availableYears, formatWon, parseAmountStrict, toNumber, normalizeMethodText,
} from '../src/lib/ledger.js';
import { ledgerWorkbookBytes } from '../src/lib/excel.js';

const excelSerial = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
};

test('부가세 계산: 공급가액 10% / 총액에서 10/110 분리', () => {
  assert.equal(vatFromSupply(20000), 2000);
  assert.equal(vatFromSupply(0), 0);
  assert.deepEqual(splitTotal(22000), { supply: 20000, vat: 2000 });
  assert.deepEqual(splitTotal(50000), { supply: 45455, vat: 4545 });
  assert.deepEqual(splitTotal(-11000), { supply: -10000, vat: -1000 });
  assert.deepEqual(splitTotal(0), { supply: 0, vat: 0 });
});

test('금액 파싱', () => {
  assert.equal(toNumber('₩1,234,567'), 1234567);
  assert.equal(toNumber('(12,000)'), -12000);
  assert.equal(parseAmountStrict(' 29,700원 '), 29700);
  assert.equal(parseAmountStrict(''), null);
  assert.equal(parseAmountStrict('2026-12-05'), null);
  assert.equal(formatWon(1234567), '1,234,567원');
  assert.equal(formatWon(-5000), '-5,000원');
});

test('다양한 날짜 형식 파싱', () => {
  assert.equal(parseFlexibleDate('2026-12-05'), '2026-12-05');
  assert.equal(parseFlexibleDate('2026.12.05'), '2026-12-05');
  assert.equal(parseFlexibleDate('2026/12/5 14:23:00'), '2026-12-05');
  assert.equal(parseFlexibleDate('2026년 12월 5일'), '2026-12-05');
  assert.equal(parseFlexibleDate('20261205'), '2026-12-05');
  assert.equal(parseFlexibleDate('12/05', 2026), '2026-12-05');
  assert.equal(parseFlexibleDate(excelSerial('2026-12-05')), '2026-12-05');
  assert.equal(parseFlexibleDate('메모'), null);
  assert.equal(parseFlexibleDate('2026-02-30'), null);
  assert.equal(parseFlexibleDate(''), null);
  assert.equal(isValidISODate('2026-12-05'), true);
  assert.equal(isValidISODate('2026-13-01'), false);
});

test('자동 계정과목 추천 — AI·서버 해외결제 규칙', () => {
  const vendors = ['OPENAI', 'ANTHROPIC', 'CLAUDE.AI', 'GEMINI', 'GOOGLE *Google One', 'RAILWAY', 'VERCEL', 'SUPABASE', 'GITHUB', 'CLOUDFLARE', 'CURSOR'];
  for (const v of vendors) {
    const r = suggestFromText(v, '사용료');
    assert.equal(r.account, '지급수수료(AI·서버)', `${v} → 지급수수료(AI·서버)`);
    assert.equal(r.overseas, true, `${v} → 해외결제`);
  }
  const gabia = suggestFromText('GABIA', '도메인 갱신');
  assert.equal(gabia.account, '도메인·소프트웨어');
  assert.equal(gabia.overseas, false);
  const namecheap = suggestFromText('NAMECHEAP', '도메인');
  assert.equal(namecheap.account, '도메인·소프트웨어');
  assert.equal(namecheap.overseas, true);
  const tax1 = suggestFromText('위택스', '등록면허세');
  assert.equal(tax1.account, '세금과공과');
  assert.equal(tax1.overseas, false);
  assert.equal(suggestFromText('등록면허세', '').account, '세금과공과');
  // 단어 경계: KTX는 통신비(KT)가 아니라 여비교통비
  assert.equal(suggestFromText('KTX 예매', '').account, '여비교통비');
  assert.equal(suggestFromText('SKT', '휴대폰 요금').account, '통신비');
  assert.equal(suggestFromText('META', '인스타그램 광고').account, '광고선전비');
  assert.equal(suggestFromText('알 수 없는 가게', '간식').account, '기타경비');
});

test('원희 님 맞춤 배지', () => {
  const overseas = { type: '비용', method: '사업용 신용카드', overseas: true };
  const b1 = getBadges(overseas);
  assert.equal(b1.length, 1);
  assert.equal(b1[0].kind, 'overseas');
  assert.match(b1[0].text, /연말정산 카드공제 비대상/);
  assert.match(b1[0].text, /부가세 매입공제 제외/);

  const personal = { type: '비용', method: '개인 카드', overseas: false };
  assert.equal(needsPersonalCardWarning(personal), true);
  const b2 = getBadges(personal);
  assert.equal(b2.length, 1);
  assert.equal(b2[0].kind, 'personal');
  assert.match(b2[0].text, /연말정산 간소화에서 제외 필요/);
  assert.match(b2[0].text, /이중공제 방지/);

  assert.equal(needsPersonalCardWarning({ type: '비용', method: '개인 카드', overseas: true }), false);
  assert.equal(needsPersonalCardWarning({ type: '수입', method: '개인 카드', overseas: false }), false);
  assert.equal(needsPersonalCardWarning({ type: '고정자산', method: '개인 카드', overseas: false }), false);
  assert.equal(getBadges({ ...overseas, method: '개인 카드' }).length, 1);
});

test('부가세 매입세액 공제 대상 판정', () => {
  assert.equal(isVatDeductible({ type: '비용', method: '사업용 신용카드', overseas: false, vat: 2000 }), true);
  assert.equal(isVatDeductible({ type: '비용', method: '사업용 계좌', overseas: false, vat: 500 }), true);
  assert.equal(isVatDeductible({ type: '고정자산', method: '사업용 신용카드', overseas: false, vat: 120000 }), true);
  assert.equal(isVatDeductible({ type: '비용', method: '개인 카드', overseas: false, vat: 1364 }), false);
  assert.equal(isVatDeductible({ type: '비용', method: '사업용 신용카드', overseas: true, vat: 0 }), false);
  assert.equal(isVatDeductible({ type: '수입', method: '사업용 계좌', overseas: false, vat: 180000 }), false);
  assert.equal(isVatDeductible({ type: '비용', method: '사업용 신용카드', overseas: false, vat: 0 }), false);
});

test('연도별 집계 — 샘플 데이터', () => {
  const tx = sampleTransactions();
  assert.equal(tx.length, 15);
  const s = summarize(tx, 2026);
  assert.equal(s.counts.total, 15);
  assert.equal(s.counts.income, 2);
  assert.equal(s.counts.expense, 12);
  assert.equal(s.counts.asset, 1);
  assert.equal(s.income, 2750000);
  assert.equal(s.incomeVat, 275000);
  assert.equal(s.expense, 348291);
  assert.equal(s.businessIncome, 2401709);
  assert.equal(s.deductibleVat, 132745);
  assert.equal(s.assetTotal, 1320000);
  assert.equal(s.personalWarnings, 1);
  assert.equal(s.overseasCount, 6);
  assert.equal(s.monthly[11].income, 2750000);
  assert.equal(s.monthly[11].expense, 348291);
  assert.equal(s.byAccount[0].account, '지급수수료(AI·서버)');
  assert.equal(s.byAccount[0].amount, 166700);
  const shareSum = s.byAccount.reduce((a, r) => a + r.share, 0);
  assert.ok(Math.abs(shareSum - 100) < 0.001);
  assert.equal(s.byAccount.reduce((a, r) => a + r.amount, 0), s.expense);

  const s27 = summarize(tx, 2027);
  assert.equal(s27.counts.total, 0);
  assert.equal(s27.businessIncome, 0);
  assert.equal(filterByYear(tx, 2026).length, 15);
  assert.ok(availableYears(tx).includes(2026) && availableYears(tx).includes(2027));
});

test('엑셀 헤더 행·컬럼 자동 추론 (카드 명세서)', () => {
  const matrix = [
    ['현대카드 이용대금명세서 (예시)', '', '', ''],
    ['이용일자', '가맹점명', '이용금액', '카드종류'],
    ['2026-12-02', 'OPENAI', 29700, '현대카드'],
    ['2026-12-04', 'GABIA', 22000, '현대카드'],
    ['2026-12-16', '위택스', 40500, '현대카드'],
  ];
  const h = findHeaderRow(matrix);
  assert.equal(h, 1);
  const c = inferColumns(matrix[h], matrix.slice(h + 1));
  assert.equal(c.date, 0);
  assert.equal(c.vendor, 1);
  assert.equal(c.amount, 2);
  assert.equal(c.method, 3);
  assert.equal(c.deposit, -1);
  assert.equal(c.vat, -1);
});

test('엑셀 헤더·컬럼 추론 (은행 출금/입금)', () => {
  const matrix = [
    ['거래일', '내용', '출금', '입금', '잔액'],
    ['2026-12-03', '카드대금', -55000, '', 1000000],
    ['2026-12-05', '정산입금', '', 990000, 1990000],
  ];
  const h = findHeaderRow(matrix);
  assert.equal(h, 0);
  const c = inferColumns(matrix[h], matrix.slice(h + 1));
  assert.equal(c.date, 0);
  assert.equal(c.amount, 2);
  assert.equal(c.deposit, 3);
  assert.equal(c.vendor, 1); // 내용을 거래처로 폴백
});

test('일괄 등록 미리보기 행 만들기 (카드 명세서)', () => {
  const matrix = [
    ['현대카드 이용대금명세서 (예시)', '', '', ''],
    ['이용일자', '가맹점명', '이용금액', '카드종류'],
    ['2026-12-02', 'OPENAI', 29700, '현대카드'],
    ['2026-12-04', 'GABIA', 22000, '현대카드'],
    ['2026-12-09', 'SKT', 55000, '현대카드'],
    ['2026-12-10', 'META', 50000, '현대카드'],
    ['2026-12-14', 'NAMECHEAP', 15000, '현대카드'],
    ['2026-12-16', '위택스', 40500, '현대카드'],
  ];
  const headerIndex = findHeaderRow(matrix);
  const mapping = inferColumns(matrix[headerIndex], matrix.slice(headerIndex + 1));
  const { rows, skipped } = buildImportRows(matrix, mapping, { headerIndex });
  assert.equal(skipped, 0);
  assert.equal(rows.length, 6);

  const [openai, gabia, skt, meta, namecheap, wita] = rows;
  assert.equal(openai.account, '지급수수료(AI·서버)');
  assert.equal(openai.overseas, true);
  assert.equal(openai.vat, 0);
  assert.equal(openai.supply, 29700);
  assert.equal(openai.method, '사업용 신용카드');
  assert.equal(openai.type, '비용');

  assert.equal(gabia.account, '도메인·소프트웨어');
  assert.equal(gabia.supply, 20000);
  assert.equal(gabia.vat, 2000);

  assert.equal(skt.account, '통신비');
  assert.equal(skt.supply, 50000);
  assert.equal(skt.vat, 5000);

  assert.equal(meta.account, '광고선전비');
  assert.equal(meta.supply, 45455);
  assert.equal(meta.vat, 4545);

  assert.equal(namecheap.account, '도메인·소프트웨어');
  assert.equal(namecheap.overseas, true);

  assert.equal(wita.account, '세금과공과');
  assert.equal(wita.vat, 0);
  assert.equal(wita.supply, 40500);

  // 미리보기 행 편집 헬퍼
  const edited = recalcImportRow(gabia, 33000);
  assert.equal(edited.total, 33000);
  assert.equal(edited.supply, 30000);
  assert.equal(edited.vat, 3000);
  const zeroed = setImportRowVatMode(gabia, 'zero');
  assert.equal(zeroed.vat, 0);
  assert.equal(zeroed.supply, 22000);
  assert.equal(setImportRowVatMode(zeroed, 'auto').vat, 2000);
});

test('일괄 등록 미리보기 행 (은행 파일)', () => {
  const matrix = [
    ['거래일', '내용', '출금', '입금', '잔액'],
    ['2026-12-03', 'OPENAI 결제', -29700, '', 1000000],
    ['2026-12-05', '앱 정산 입금', '', 990000, 1990000],
    ['합 계', '', '', '', ''],
  ];
  const headerIndex = findHeaderRow(matrix);
  const mapping = inferColumns(matrix[headerIndex], matrix.slice(headerIndex + 1));
  const { rows, skipped } = buildImportRows(matrix, mapping, { headerIndex });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].type, '비용');
  assert.equal(rows[0].total, 29700);
  assert.equal(rows[0].date, '2026-12-03');
  assert.equal(rows[0].account, '지급수수료(AI·서버)');
  assert.equal(rows[0].overseas, true);
  assert.equal(rows[1].type, '수입');
  assert.equal(rows[1].total, 990000);
  assert.equal(rows[1].account, '매출');
  assert.ok(skipped >= 1); // 빈 금액 행(합계)은 건너뜀
});

test('국세청 간편장부 시트 행 구성', () => {
  const tx = sampleTransactions();
  const sheet = buildLedgerSheet(tx, 2026);
  assert.equal(sheet.aoa[0][0], '간편장부 (2026년 귀속)');
  assert.deepEqual(sheet.aoa[3], ['일자', '거래내용', '거래처', '수입', '', '비용', '', '고정자산', '비고']);
  assert.deepEqual(sheet.aoa[4], ['', '', '', '금액', '부가세', '금액', '부가세', '증감', '']);
  assert.equal(sheet.aoa.length, 5 + 15 + 1);
  // 첫 데이터는 수입 행
  assert.equal(sheet.aoa[5][0], '2026-12-01');
  assert.equal(sheet.aoa[5][3], 1800000);
  assert.equal(sheet.aoa[5][4], 180000);
  assert.equal(sheet.aoa[5][5], '');
  // 해외결제 행에는 비고 안내
  const openaiRow = sheet.aoa.find((r) => r[2] === 'OPENAI');
  assert.ok(openaiRow[8].includes('해외결제'));
  assert.equal(openaiRow[5], 29700);
  assert.equal(openaiRow[6], 0);
  // 개인카드 행에는 경고 비고
  const coupangRow = sheet.aoa.find((r) => r[2] === '쿠팡');
  assert.ok(coupangRow[8].includes('연말정산 간소화 제외 필요'));
  // 고정자산 행
  const assetRow = sheet.aoa.find((r) => r[2] === '애플 스토어');
  assert.equal(assetRow[7], 1320000);
  // 합계 행
  const total = sheet.aoa[sheet.aoa.length - 1];
  assert.equal(total[0], '합계');
  assert.equal(total[3], 2750000);
  assert.equal(total[4], 275000);
  assert.equal(total[5], 348291);
  assert.equal(total[7], 1320000);
  // 비용 부가세 합계 검산: 2,000(GABIA)+1,364(쿠팡)+1,200(카카오T)+5,000(SKT)+4,545(META)
  assert.equal(total[6], 2000 + 1364 + 1200 + 5000 + 4545);
});

test('계정과목별 합계표 시트', () => {
  const tx = sampleTransactions();
  const sheet = buildSummarySheet(tx, 2026);
  const flat = sheet.aoa.flat().join('|');
  assert.ok(sheet.aoa[0][0].includes('총수입금액 및 필요경비명세서'));
  assert.ok(flat.includes('수입 합계'));
  assert.ok(flat.includes('필요경비 합계'));
  assert.ok(flat.includes('지급수수료(AI·서버)'));
  const rows = sheet.aoa;
  const incomeRow = rows.find((r) => r[0] === '수입 합계');
  assert.equal(incomeRow[3], 2750000);
  const expRow = rows.find((r) => r[0] === '필요경비 합계');
  assert.equal(expRow[3], 348291);
  const bizRow = rows.find((r) => String(r[0]).startsWith('사업소득'));
  assert.equal(bizRow[1], 2401709);
  assert.equal(bizRow[2], '이익');
  const vatRow = rows.find((r) => String(r[0]).startsWith('부가세 공제 대상'));
  assert.equal(vatRow[1], 132745);
  // 병합 범위가 시트 범위 안에 있는지
  for (const m of sheet.merges) {
    assert.ok(m.s.r < rows.length && m.e.c < 6);
  }
});

test('엑셀 워크북 바이트 생성 → 다시 읽어 시트 확인', () => {
  const tx = sampleTransactions();
  const bytes = ledgerWorkbookBytes(tx, 2026);
  const wb = XLSX.read(bytes, { type: 'array' });
  assert.deepEqual(wb.SheetNames, ['간편장부', '계정과목별 합계표']);
  const ws = wb.Sheets['간편장부'];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1 });
  assert.equal(aoa[0][0], '간편장부 (2026년 귀속)');
  assert.ok(aoa.some((r) => r[0] === '합계'));
  const ws2 = wb.Sheets['계정과목별 합계표'];
  const aoa2 = XLSX.utils.sheet_to_json(ws2, { header: 1 });
  assert.ok(aoa2.some((r) => r[0] === '수입 합계'));
});

test('거래 정규화·중복 키·계정 목록', () => {
  const n = normalizeTransaction({ date: '2026-12-05', type: '비용', vendor: ' OPENAI ', method: '사업용 신용카드', account: '지급수수료(AI·서버)', total: 29700, overseas: true });
  assert.equal(n.total, 29700);
  assert.equal(n.supply, 29700);
  assert.equal(n.vat, 0);
  assert.equal(n.vendor, 'OPENAI');
  assert.ok(n.id);
  assert.equal(dedupeKey(n), '2026-12-05|비용|OPENAI|29700');
  assert.equal(normalizeMethodText('현대카드'), '사업용 신용카드');
  assert.equal(normalizeMethodText('개인카드'), '개인 카드');
  assert.equal(normalizeMethodText('케이뱅크 계좌'), '사업용 계좌');
  assert.ok(accountsForType('수입').includes('매출'));
  assert.ok(accountsForType('비용', ['특별비']).includes('특별비'));
  assert.equal(accountsForType('수입', ['특별비']).includes('특별비'), true);
});
