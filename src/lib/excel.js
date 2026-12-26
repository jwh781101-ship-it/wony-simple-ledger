import * as XLSX from 'xlsx';
import { buildLedgerSheet, buildSummarySheet, buildEvidenceSheet } from './ledger.js';

function applyMoneyFormat(ws, colIndexes, startRow = 0) {
  if (!ws || !ws['!ref']) return;
  const range = XLSX.utils.decode_range(ws['!ref']);
  for (let r = Math.max(range.s.r, startRow); r <= range.e.r; r++) {
    for (const c of colIndexes) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (cell && cell.t === 'n') cell.z = '#,##0';
    }
  }
}

export function buildLedgerWorkbook(transactions, year) {
  const wb = XLSX.utils.book_new();

  const ledger = buildLedgerSheet(transactions, year);
  const ws1 = XLSX.utils.aoa_to_sheet(ledger.aoa);
  ws1['!merges'] = ledger.merges;
  ws1['!cols'] = ledger.cols;
  ws1['!rows'] = [{ hpt: 26 }, {}, {}, { hpt: 20 }, { hpt: 20 }];
  applyMoneyFormat(ws1, [3, 4, 5, 6, 7], 5);
  XLSX.utils.book_append_sheet(wb, ws1, '간편장부');

  const summary = buildSummarySheet(transactions, year);
  const ws2 = XLSX.utils.aoa_to_sheet(summary.aoa);
  ws2['!merges'] = summary.merges;
  ws2['!cols'] = summary.cols;
  ws2['!rows'] = [{ hpt: 26 }];
  applyMoneyFormat(ws2, [3, 4, 5], 4);
  XLSX.utils.book_append_sheet(wb, ws2, '계정과목별 합계표');

  // 해명자료 제출용 취재증빙·안분 명세 (업무비율(%), 원결제액, 인정경비액, 증빙URL, 취재메모 포함)
  const evidence = buildEvidenceSheet(transactions, year);
  const ws3 = XLSX.utils.aoa_to_sheet(evidence.aoa);
  ws3['!merges'] = evidence.merges;
  ws3['!cols'] = evidence.cols;
  ws3['!rows'] = [{ hpt: 26 }];
  applyMoneyFormat(ws3, [7, 8, 9, 10], 4);
  XLSX.utils.book_append_sheet(wb, ws3, '취재증빙·안분명세');

  return wb;
}

/** 브라우저에서 국세청 간편장부 양식 .xlsx 내려받기. 내려받은 파일명을 돌려준다. */
export function exportLedgerWorkbook(transactions, year) {
  const wb = buildLedgerWorkbook(transactions, year);
  const filename = `워니메이커스_간편장부_${year}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

/** Node 테스트용: 워크북을 Uint8Array로 만든다. */
export function ledgerWorkbookBytes(transactions, year) {
  const wb = buildLedgerWorkbook(transactions, year);
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}

/** 업로드 예시 파일(현대카드 명세서 형태) 내려받기 */
export function downloadSampleImportXlsx() {
  const aoa = [
    ['현대카드 이용대금명세서 (예시 파일)', '', '', ''],
    ['이용일자', '가맹점명', '이용금액', '카드종류'],
    ['2026-12-02', 'OPENAI', 29700, '현대카드'],
    ['2026-12-04', 'GABIA', 22000, '현대카드'],
    ['2026-12-09', 'SKT', 55000, '현대카드'],
    ['2026-12-10', 'META', 50000, '현대카드'],
    ['2026-12-14', 'NAMECHEAP', 15000, '현대카드'],
    ['2026-12-16', '위택스', 40500, '현대카드'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 14 }, { wch: 26 }, { wch: 14 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '이용내역');
  const filename = '워니간편장부_업로드_예시.xlsx';
  XLSX.writeFile(wb, filename);
  return filename;
}

/**
 * 브라우저에서 .xlsx/.xls/.csv 파일을 읽어 시트별 행렬(matrix)로 돌려준다.
 * CSV는 UTF-8을 먼저 시도하고 실패하면 EUC-KR(CP949)로 읽는다.
 */
export async function parseWorkbookFile(file) {
  const buf = await file.arrayBuffer();
  const isCsv = /\.csv$/i.test(file.name || '') || /csv/i.test(file.type || '');
  let wb;
  if (isCsv) {
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      try {
        text = new TextDecoder('euc-kr').decode(buf);
      } catch {
        text = new TextDecoder().decode(buf);
      }
    }
    wb = XLSX.read(text.replace(/^\uFEFF/, ''), { type: 'string', raw: false });
  } else {
    wb = XLSX.read(buf, { type: 'array', cellDates: false });
  }

  const sheets = wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: false });
    return {
      name,
      matrix: matrix.map((row) => (row || []).map((c) => (typeof c === 'string' ? c.trim() : c))),
    };
  }).filter((s) => s.matrix.length > 0);

  if (!sheets.length) throw new Error('시트에서 읽을 수 있는 내용이 없습니다.');
  return { sheets };
}
