import { useMemo, useRef, useState } from 'react';
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, X, RotateCcw, Info,
} from 'lucide-react';
import {
  ACCOUNT_COLORS, EXPENSE_ACCOUNTS, INCOME_ACCOUNTS, METHODS, TYPES,
  accountsForType, buildImportRows, dedupeKey, findHeaderRow, formatNumber, formatWon,
  inferColumns, recalcImportRow, setImportRowVatMode,
} from '../lib/ledger.js';
import { parseWorkbookFile, downloadSampleImportXlsx } from '../lib/excel.js';
import { inputCls, selectCls, primaryBtn, secondaryBtn, InfoBanner } from './ui.jsx';

const COLUMN_ROLES = [
  { key: 'date', label: '날짜 *', required: true },
  { key: 'vendor', label: '거래처' },
  { key: 'description', label: '내용 (적요)' },
  { key: 'amount', label: '결제 금액 (지출 · 합계)' },
  { key: 'deposit', label: '입금 (수입)' },
  { key: 'vat', label: '부가세' },
  { key: 'method', label: '결제수단' },
];

const colName = (i) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? String(Math.floor(i / 26)) : '');

function refitRow(row) {
  if (row.overseas || row.vatMode === 'zero') {
    return { ...row, vat: 0, supply: row.total, vatMode: 'zero' };
  }
  const s = { supply: Math.round(row.total) - Math.round(row.total / 11), vat: Math.round(row.total / 11) };
  return { ...row, supply: s.supply, vat: s.vat, vatMode: 'auto' };
}

export default function ImportTab({ transactions, year, onAddImported, showToast }) {
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [headerIndex, setHeaderIndex] = useState(0);
  const [mapping, setMapping] = useState(null);
  const [defaultType, setDefaultType] = useState('비용');
  const [defaultMethod, setDefaultMethod] = useState('사업용 신용카드');
  const [rows, setRows] = useState([]);
  const [skipped, setSkipped] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const matrix = sheets[sheetIndex]?.matrix || [];
  const headers = matrix[headerIndex] || [];
  const columnCount = useMemo(() => {
    let max = 0;
    for (const r of matrix.slice(0, 60)) max = Math.max(max, (r || []).length);
    return Math.min(max, 30);
  }, [matrix]);

  const headerCandidates = useMemo(() => {
    const out = [];
    matrix.forEach((r, i) => {
      const cells = (r || []).filter((c) => c != null && String(c).trim() !== '');
      if (cells.length >= 2) out.push({ index: i, preview: cells.slice(0, 4).map((c) => String(c).slice(0, 14)).join(' · ') });
    });
    return out.slice(0, 12);
  }, [matrix]);

  const existingKeys = useMemo(() => new Set(transactions.map(dedupeKey)), [transactions]);

  const markDuplicates = (list) =>
    list.map((r) => {
      const dup = existingKeys.has(dedupeKey(r));
      return { ...r, duplicate: dup, include: dup ? false : r.include };
    });

  const applySheet = (allSheets, idx, cfg = {}) => {
    const m = allSheets[idx].matrix;
    const hIdx = cfg.headerIndex ?? findHeaderRow(m);
    const hs = m[hIdx] || [];
    const mp = cfg.mapping ?? inferColumns(hs, m.slice(hIdx + 1));
    const dType = cfg.defaultType ?? defaultType;
    const dMethod = cfg.defaultMethod ?? defaultMethod;
    const built = buildImportRows(m, mp, { headerIndex: hIdx, defaultType: dType, defaultMethod: dMethod, defaultYear: year });
    setHeaderIndex(hIdx);
    setMapping(mp);
    setDefaultType(dType);
    setDefaultMethod(dMethod);
    setRows(markDuplicates(built.rows));
    setSkipped(built.skipped);
    // 자동 추론된 기본값을 UI에 반영
    if (cfg.defaultType == null) {
      // no-op: keep user's choice
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const parsed = await parseWorkbookFile(file);
      if (!parsed.sheets.length) throw new Error('읽을 수 있는 시트가 없습니다.');
      setFileName(file.name);
      setSheets(parsed.sheets);
      setSheetIndex(0);
      const m = parsed.sheets[0].matrix;
      const hIdx = findHeaderRow(m);
      const mp = inferColumns(m[hIdx] || [], m.slice(hIdx + 1));
      // 카드 명세서에 입금 열이 없으면 기본값을 그대로 사용
      const built = buildImportRows(m, mp, { headerIndex: hIdx, defaultType, defaultMethod, defaultYear: year });
      setHeaderIndex(hIdx);
      setMapping(mp);
      setRows(markDuplicates(built.rows));
      setSkipped(built.skipped);
      if (!built.rows.length) {
        setError('인식된 거래가 없습니다. 머리글 행과 날짜·금액 컬럼을 직접 선택해 보세요.');
      }
    } catch (e) {
      console.error(e);
      setError(`파일을 읽지 못했습니다: ${e?.message || e}`);
    } finally {
      setLoading(false);
    }
  };

  const resetImport = () => {
    setFileName('');
    setSheets([]);
    setSheetIndex(0);
    setHeaderIndex(0);
    setMapping(null);
    setRows([]);
    setSkipped(0);
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const updateConfig = (patch) => {
    if (!sheets.length) return;
    const next = {
      headerIndex: patch.headerIndex ?? headerIndex,
      mapping: patch.mapping ?? mapping,
      defaultType: patch.defaultType ?? defaultType,
      defaultMethod: patch.defaultMethod ?? defaultMethod,
      sheetIndex: patch.sheetIndex ?? sheetIndex,
    };
    const list = sheets;
    const m = list[next.sheetIndex].matrix;
    if (patch.sheetIndex != null) {
      next.headerIndex = findHeaderRow(m);
      next.mapping = inferColumns(m[next.headerIndex] || [], m.slice(next.headerIndex + 1));
    } else if (patch.headerIndex != null) {
      next.mapping = inferColumns(m[next.headerIndex] || [], m.slice(next.headerIndex + 1));
    }
    const built = buildImportRows(m, next.mapping, {
      headerIndex: next.headerIndex, defaultType: next.defaultType, defaultMethod: next.defaultMethod, defaultYear: year,
    });
    setSheetIndex(next.sheetIndex);
    setHeaderIndex(next.headerIndex);
    setMapping(next.mapping);
    setDefaultType(next.defaultType);
    setDefaultMethod(next.defaultMethod);
    setRows(markDuplicates(built.rows));
    setSkipped(built.skipped);
  };

  const updateRow = (key, updater) => {
    setRows((prev) => prev.map((r) => (r.key === key ? updater(r) : r)));
  };

  const onMappingChange = (role, value) => {
    updateConfig({ mapping: { ...mapping, [role]: Number(value) } });
  };

  const canBuild = !!mapping && mapping.date >= 0 && (mapping.amount >= 0 || mapping.deposit >= 0);
  const selected = rows.filter((r) => r.include && !r.duplicate);
  const dupCount = rows.filter((r) => r.duplicate).length;
  const selectedTotal = selected.reduce((s, r) => s + (Number(r.total) || 0), 0);
  const allChecked = rows.length > 0 && rows.every((r) => r.include || r.duplicate);

  const toggleAll = (checked) => {
    setRows((prev) => prev.map((r) => (r.duplicate ? r : { ...r, include: checked })));
  };

  const handleRegister = () => {
    if (!selected.length) {
      showToast('등록할 거래를 선택해 주세요.', 'error');
      return;
    }
    const result = onAddImported(selected);
    showToast(
      result.duplicates
        ? `${result.added}건을 장부에 등록했습니다. (이미 있는 ${result.duplicates}건 제외)`
        : `${result.added}건을 장부에 등록했습니다.`,
      'ok',
    );
    resetImport();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">엑셀 · CSV 일괄 업로드</h2>
        <p className="mt-1 text-[15px] text-slate-500">
          카드사(현대카드 등) · 은행에서 내려받은 <strong className="font-bold text-slate-700">.xlsx / .xls / .csv</strong> 파일을 그대로 올리면 날짜 · 거래처 · 금액 컬럼을 자동으로 찾아 계정과목까지 추천합니다.
        </p>
      </div>

      {error ? (
        <div role="alert" className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-[15px] font-semibold text-rose-700">
          <AlertTriangle size={19} className="mt-0.5 shrink-0" />
          <span className="min-w-0">{error}</span>
        </div>
      ) : null}

      {!sheets.length ? (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer?.files?.[0];
              if (f) handleFile(f);
            }}
            className={`rounded-3xl border-2 border-dashed bg-white px-5 py-10 text-center shadow-sm transition-colors sm:py-14 ${
              dragOver ? 'border-emerald-500 bg-emerald-50' : 'border-slate-300'
            }`}
          >
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Upload size={28} />
            </div>
            <p className="mt-4 text-[19px] font-extrabold text-slate-900">엑셀 · CSV 파일을 여기에 끌어다 놓거나</p>
            <p className="mt-1 text-[15px] text-slate-500">파일 선택 버튼을 눌러 주세요. 파일은 브라우저 안에서만 읽습니다.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className={primaryBtn} disabled={loading} data-testid="import-choose-file">
                <FileSpreadsheet size={20} /> {loading ? '읽는 중…' : '파일 선택'}
              </button>
              <button type="button" onClick={() => downloadSampleImportXlsx()} className={secondaryBtn}>
                <Download size={19} /> 예시 파일(카드 명세서 .xlsx) 내려받기
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="text-lg font-extrabold text-slate-900">이렇게 동작합니다</h3>
            <ol className="mt-2 space-y-2 text-[15px] leading-relaxed text-slate-600">
              <li><span className="font-bold text-emerald-700">1.</span> 파일을 올리면 시트와 머리글 행, 날짜·거래처·금액 컬럼을 자동으로 찾습니다.</li>
              <li><span className="font-bold text-emerald-700">2.</span> 미리보기에서 계정과목·해외결제·부가세를 확인하고 필요하면 고칠 수 있습니다. <span className="text-slate-500">(카드 승인금액은 부가세 포함 총액으로 보고 공급가액과 부가세를 자동 분리합니다.)</span></li>
              <li><span className="font-bold text-emerald-700">3.</span> <strong className="font-bold text-slate-700">등록</strong>을 누르면 장부에 한 번에 들어갑니다. 이미 등록된 거래(날짜 · 구분 · 거래처 · 합계가 같음)는 자동으로 제외됩니다.</li>
            </ol>
            <div className="mt-3">
              <InfoBanner tone="tip">
                <strong>자동 계정과목 추천</strong>: OPENAI · ANTHROPIC · CLAUDE · GEMINI · GOOGLE · RAILWAY · VERCEL · SUPABASE · GITHUB · CLOUDFLARE · CURSOR → <b>지급수수료(AI·서버)</b> + 해외결제 체크, GABIA · NAMECHEAP → <b>도메인·소프트웨어</b>, 위택스 · 등록면허세 → <b>세금과공과</b>(부가세 0원), 그 밖에 통신비 · 광고선전비 · 여비교통비 · 소모품비 등도 자동 추천합니다.
              </InfoBanner>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* 파일 정보 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                <FileSpreadsheet size={22} />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[16.5px] font-extrabold text-slate-900">{fileName}</div>
                <div className="text-[13.5px] text-slate-500">
                  시트 {sheets.length}개 · {matrix.length}행 읽음 · {selected.length}건 등록 대상
                </div>
              </div>
            </div>
            <button type="button" onClick={resetImport} className={secondaryBtn + ' min-h-11 text-[15px]'}>
              <RotateCcw size={17} /> 다른 파일 올리기
            </button>
          </div>

          {/* 시트·머리글·컬럼 매핑 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="text-lg font-extrabold text-slate-900">1. 시트 · 컬럼 확인</h3>
            <p className="mt-1 text-[14.5px] text-slate-500">자동으로 찾은 결과입니다. 다르면 바꿔 주세요.</p>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {sheets.length > 1 ? (
                <div>
                  <label htmlFor="imp-sheet" className="mb-1.5 block text-[14px] font-bold text-slate-600">시트</label>
                  <select id="imp-sheet" value={sheetIndex} onChange={(e) => updateConfig({ sheetIndex: Number(e.target.value) })} className={selectCls}>
                    {sheets.map((s, i) => (
                      <option key={s.name} value={i}>
                        {s.name} ({s.matrix.length}행)
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              <div>
                <label htmlFor="imp-header" className="mb-1.5 block text-[14px] font-bold text-slate-600">머리글 행</label>
                <select id="imp-header" value={headerIndex} onChange={(e) => updateConfig({ headerIndex: Number(e.target.value) })} className={selectCls}>
                  {headerCandidates.some((c) => c.index === headerIndex) ? null : <option value={headerIndex}>{headerIndex + 1}행</option>}
                  {headerCandidates.map((c) => (
                    <option key={c.index} value={c.index}>
                      {c.index + 1}행 · {c.preview}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="imp-type" className="mb-1.5 block text-[14px] font-bold text-slate-600">기본 구분</label>
                <select id="imp-type" value={defaultType} onChange={(e) => updateConfig({ defaultType: e.target.value })} className={selectCls}>
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[13px] text-slate-500">입금 열에 금액이 있는 행은 자동으로 ‘수입’이 됩니다.</p>
              </div>
              <div>
                <label htmlFor="imp-method" className="mb-1.5 block text-[14px] font-bold text-slate-600">기본 결제수단</label>
                <select id="imp-method" value={defaultMethod} onChange={(e) => updateConfig({ defaultMethod: e.target.value })} className={selectCls}>
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {COLUMN_ROLES.map((role) => (
                <div key={role.key}>
                  <label htmlFor={`map-${role.key}`} className="mb-1.5 block text-[13.5px] font-bold text-slate-600">
                    {role.label}
                  </label>
                  <select
                    id={`map-${role.key}`}
                    value={mapping?.[role.key] ?? -1}
                    onChange={(e) => onMappingChange(role.key, e.target.value)}
                    className={selectCls + ' px-2.5 text-[14.5px]'}
                  >
                    <option value={-1}>(없음)</option>
                    {Array.from({ length: columnCount }, (_, i) => (
                      <option key={i} value={i}>
                        {colName(i)}열 · {headers[i] != null && String(headers[i]) !== '' ? String(headers[i]).slice(0, 16) : '(빈 머리글)'}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {!canBuild ? (
              <div className="mt-3">
                <InfoBanner tone="warn">날짜 컬럼과 결제 금액(또는 입금) 컬럼을 선택해야 미리보기를 만들 수 있습니다.</InfoBanner>
              </div>
            ) : null}
          </div>

          {/* 미리보기 */}
          {canBuild ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">2. 미리보기 · 수정</h3>
                  <p className="mt-1 text-[14.5px] text-slate-500">
                    총 {rows.length}건 인식 · 건너뜀 {skipped}행{dupCount ? ` · 이미 등록됨 ${dupCount}건 제외` : ''} · 선택 {selected.length}건 (
                    <span className="font-bold text-slate-700 tabular">{formatWon(selectedTotal)}</span>)
                  </p>
                </div>
                <span className="text-[13px] text-slate-500">표는 좌우로 밀어서 볼 수 있어요 →</span>
              </div>

              {rows.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-[15px] text-slate-500">
                  이 설정으로는 인식된 거래가 없습니다. 날짜 · 금액 컬럼이나 머리글 행을 바꿔 보세요.
                </div>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[1060px] text-[14px]" data-testid="import-preview-table">
                    <thead className="bg-slate-50 text-left text-[13px] text-slate-600">
                      <tr className="whitespace-nowrap">
                        <th className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            aria-label="전체 선택"
                            checked={allChecked}
                            onChange={(e) => toggleAll(e.target.checked)}
                            className="h-4.5 w-4.5 accent-emerald-700"
                          />
                        </th>
                        <th className="px-2 py-2.5 font-bold">거래일자</th>
                        <th className="px-2 py-2.5 font-bold">거래처</th>
                        <th className="px-2 py-2.5 font-bold">내용</th>
                        <th className="px-2 py-2.5 text-right font-bold">합계 (결제금액)</th>
                        <th className="px-2 py-2.5 font-bold">구분</th>
                        <th className="px-2 py-2.5 font-bold">계정과목 (추천)</th>
                        <th className="px-2 py-2.5 text-center font-bold">해외</th>
                        <th className="px-2 py-2.5 font-bold">부가세</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((r, idx) => {
                        const acctOptions = accountsForType(r.type);
                        const acct = acctOptions.includes(r.account) ? r.account : r.account;
                        return (
                          <tr key={r.key} className={r.duplicate ? 'bg-slate-50 opacity-70' : r.include ? 'bg-white' : 'bg-slate-50/60 opacity-70'}>
                            <td className="px-3 py-2 align-top">
                              <input
                                type="checkbox"
                                aria-label={`${r.vendor || idx + 1}행 포함`}
                                checked={r.include && !r.duplicate}
                                disabled={r.duplicate}
                                onChange={(e) => updateRow(r.key, (row) => ({ ...row, include: e.target.checked }))}
                                className="mt-1 h-4.5 w-4.5 accent-emerald-700"
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <input
                                type="date"
                                aria-label="거래일자"
                                value={r.date}
                                onChange={(e) => updateRow(r.key, (row) => ({ ...row, date: e.target.value }))}
                                className="h-9 w-[130px] rounded-lg border border-slate-300 px-2 text-[13.5px] tabular"
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <input
                                type="text"
                                aria-label="거래처"
                                value={r.vendor}
                                onChange={(e) => updateRow(r.key, (row) => ({ ...row, vendor: e.target.value }))}
                                className="h-9 w-[136px] rounded-lg border border-slate-300 px-2 text-[13.5px]"
                              />
                              {r.duplicate ? (
                                <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-slate-200 px-1.5 py-0.5 text-[11.5px] font-bold text-slate-600">이미 등록됨</div>
                              ) : r.matchedRule ? (
                                <div className="mt-1 text-[11.5px] font-semibold text-emerald-700">자동 추천: {r.matchedRule}</div>
                              ) : null}
                            </td>
                            <td className="px-2 py-2 align-top">
                              <input
                                type="text"
                                aria-label="내용"
                                value={r.description}
                                onChange={(e) => updateRow(r.key, (row) => ({ ...row, description: e.target.value }))}
                                className="h-9 w-[140px] rounded-lg border border-slate-300 px-2 text-[13.5px]"
                              />
                            </td>
                            <td className="px-2 py-2 align-top text-right">
                              <input
                                type="number"
                                aria-label="합계 금액"
                                value={r.total}
                                step="1"
                                onChange={(e) => updateRow(r.key, (row) => recalcImportRow(row, e.target.value))}
                                className="h-9 w-[100px] rounded-lg border border-slate-300 px-2 text-right text-[13.5px] font-bold tabular"
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <select
                                aria-label="구분"
                                value={r.type}
                                onChange={(e) =>
                                  updateRow(r.key, (row) => {
                                    const nextType = e.target.value;
                                    const opts = accountsForType(nextType);
                                    const nextAccount = opts.includes(row.account) ? row.account : nextType === '수입' ? '매출' : '기타경비';
                                    const overseas = nextType === '수입' ? false : row.overseas;
                                    return refitRow({ ...row, type: nextType, account: nextAccount, overseas, vatMode: overseas ? 'zero' : row.vatMode });
                                  })
                                }
                                className="h-9 w-[80px] rounded-lg border border-slate-300 px-1.5 text-[13.5px]"
                              >
                                {TYPES.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-2 align-top">
                              <select
                                aria-label="계정과목"
                                value={acct}
                                onChange={(e) =>
                                  updateRow(r.key, (row) => {
                                    const nextAccount = e.target.value;
                                    if (nextAccount === '세금과공과') return refitRow({ ...row, account: nextAccount, vatMode: 'zero' });
                                    return { ...row, account: nextAccount };
                                  })
                                }
                                className="h-9 w-[172px] rounded-lg border border-slate-300 px-1.5 text-[13.5px]"
                              >
                                {[...new Set([...acctOptions, acct])].map((a) => (
                                  <option key={a} value={a}>
                                    {a}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-2 text-center align-top">
                              <input
                                type="checkbox"
                                aria-label="해외결제"
                                checked={!!r.overseas}
                                disabled={r.type === '수입'}
                                onChange={(e) =>
                                  updateRow(r.key, (row) => {
                                    if (e.target.checked) return { ...row, overseas: true, vatMode: 'zero', vat: 0, supply: row.total };
                                    return refitRow({ ...row, overseas: false, vatMode: 'auto' });
                                  })
                                }
                                className="mt-2 h-4.5 w-4.5 accent-sky-700"
                              />
                            </td>
                            <td className="px-2 py-2 align-top">
                              <button
                                type="button"
                                disabled={!!r.overseas}
                                onClick={() => updateRow(r.key, (row) => setImportRowVatMode(row, row.vat === 0 ? 'auto' : 'zero'))}
                                title="누르면 부가세 0원 ↔ 자동 10% 전환"
                                className={`h-9 w-[98px] rounded-lg border px-1.5 text-[13px] font-bold tabular ${
                                  r.vat === 0 ? 'border-slate-300 bg-slate-100 text-slate-600' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                } disabled:opacity-60`}
                              >
                                {r.vat === 0 ? '0원 (면세)' : formatNumber(r.vat) + '원'}
                              </button>
                              <div className="mt-1 text-[11.5px] text-slate-500 tabular">공급가 {formatNumber(r.supply)}</div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="text-[14px] text-slate-500">
                  <Info size={15} className="mr-1 inline-block align-[-2px]" />
                  해외결제로 체크된 행은 부가세 0원 · 매입세액 공제 제외로 저장됩니다.
                </div>
                <button type="button" onClick={handleRegister} disabled={!selected.length} className={primaryBtn} data-testid="import-register">
                  <CheckCircle2 size={20} /> 선택한 {selected.length}건 장부에 등록
                </button>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end">
            <button type="button" onClick={resetImport} className="inline-flex items-center gap-1 text-[14.5px] font-bold text-slate-500 hover:text-slate-800">
              <X size={16} /> 업로드 취소하고 처음으로
            </button>
          </div>
        </>
      )}
    </div>
  );
}
