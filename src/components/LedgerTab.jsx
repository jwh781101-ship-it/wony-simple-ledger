import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, ListFilter, X, FileText, Link2, StickyNote } from 'lucide-react';
import {
  EVIDENCE_FILTERS, evidenceStatus, filterByYear, formatNumber, formatWon, getBadges, isHttpUrl,
  matchesEvidenceFilter, recognizedAmounts, TYPES, urlHost,
} from '../lib/ledger.js';
import { BadgeChip, TypeBadge, inputCls, selectCls, primaryBtn, secondaryBtn } from './ui.jsx';

export default function LedgerTab({ transactions, year, onAdd, onEdit, onDelete, onOpenReport }) {
  const [query, setQuery] = useState('');
  const [month, setMonth] = useState('all');
  const [type, setType] = useState('all');
  const [account, setAccount] = useState('all');
  const [evidenceFilter, setEvidenceFilter] = useState('all');

  const yearTx = useMemo(() => filterByYear(transactions, year), [transactions, year]);

  const accountsInYear = useMemo(() => {
    const s = new Set();
    for (const t of yearTx) if (t.account) s.add(t.account);
    return [...s].sort();
  }, [yearTx]);

  useEffect(() => {
    if (account !== 'all' && !accountsInYear.includes(account)) setAccount('all');
  }, [accountsInYear, account]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return yearTx
      .filter((t) => {
        if (month !== 'all' && Number(String(t.date).slice(5, 7)) !== Number(month)) return false;
        if (type !== 'all' && t.type !== type) return false;
        if (account !== 'all' && t.account !== account) return false;
        if (!matchesEvidenceFilter(t, evidenceFilter)) return false;
        if (q) {
          const hay = `${t.vendor} ${t.description} ${t.account} ${t.method} ${t.evidenceMemo || ''} ${t.evidenceUrl || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }, [yearTx, query, month, type, account, evidenceFilter]);

  const filteredTotal = useMemo(() => filtered.reduce((s, t) => s + (Number(t.total) || 0), 0), [filtered]);
  const filteredRecognized = useMemo(
    () => filtered.reduce((s, t) => (t.type === '수입' ? s : s + recognizedAmounts(t).total), 0),
    [filtered],
  );
  const filteredHasApportioned = useMemo(() => filtered.some((t) => recognizedAmounts(t).apportioned), [filtered]);
  const hasFilter = query.trim() !== '' || month !== 'all' || type !== 'all' || account !== 'all' || evidenceFilter !== 'all';

  const clearFilters = () => {
    setQuery('');
    setMonth('all');
    setType('all');
    setAccount('all');
    setEvidenceFilter('all');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {year}년 거래내역
          </h2>
          <p className="text-[15px] text-slate-500">
            총 <span className="font-bold text-slate-700">{yearTx.length}건</span> · 화면에 표시된 거래의 결제 합계{' '}
            <span className="font-bold text-slate-700 tabular">{formatWon(filteredTotal)}</span>
            {filteredHasApportioned ? (
              <>
                {' '}· 인정 경비{' '}
                <span className="font-bold text-emerald-800 tabular">{formatWon(filteredRecognized)}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenReport}
            className={secondaryBtn + ' min-h-11 px-3.5 text-[15px]'}
            data-testid="open-report"
          >
            <FileText size={18} /> 소명 리포트
          </button>
          <div className="hidden md:block">
            <button type="button" onClick={onAdd} className={primaryBtn} data-testid="add-tx-desktop">
              <Plus size={20} /> 거래 추가
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="relative">
          <Search size={19} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="거래처 · 내용 · 계정과목 · 취재 메모 검색"
            aria-label="거래 검색"
            className={inputCls + ' pl-11'}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select aria-label="월 필터" value={String(month)} onChange={(e) => setMonth(e.target.value)} className={selectCls + ' px-2.5 text-[15px]'}>
            <option value="all">전체 월</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={String(i + 1)}>
                {i + 1}월
              </option>
            ))}
          </select>
          <select aria-label="구분 필터" value={type} onChange={(e) => setType(e.target.value)} className={selectCls + ' px-2.5 text-[15px]'}>
            <option value="all">전체 구분</option>
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select aria-label="계정과목 필터" value={account} onChange={(e) => setAccount(e.target.value)} className={selectCls + ' px-2.5 text-[15px]'}>
            <option value="all">전체 계정</option>
            {accountsInYear.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            aria-label="소명 자료 필터"
            value={evidenceFilter}
            onChange={(e) => setEvidenceFilter(e.target.value)}
            className={selectCls + ' px-2.5 text-[15px]'}
            data-testid="evidence-filter"
          >
            {EVIDENCE_FILTERS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.key === 'all' ? '전체 소명' : f.label}
              </option>
            ))}
          </select>
        </div>
        {hasFilter ? (
          <div className="mt-2.5 flex items-center justify-between gap-2 text-[14px] text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <ListFilter size={16} /> 검색 결과 {filtered.length}건
            </span>
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-emerald-700 hover:bg-emerald-50">
              <X size={15} /> 필터 지우기
            </button>
          </div>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
          <p className="text-lg font-bold text-slate-700">
            {yearTx.length === 0 ? `${year}년에 기록된 거래가 아직 없습니다.` : '조건에 맞는 거래가 없습니다.'}
          </p>
          <p className="mt-1.5 text-[15px] text-slate-500">
            {yearTx.length === 0 ? '첫 거래를 추가하거나 엑셀·CSV 파일로 한 번에 올려 보세요.' : '검색어나 필터를 바꿔 보세요.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {yearTx.length === 0 ? (
              <button type="button" onClick={onAdd} className={primaryBtn}>
                <Plus size={19} /> 거래 추가
              </button>
            ) : (
              <button type="button" onClick={clearFilters} className={secondaryBtn}>
                필터 지우기
              </button>
            )}
          </div>
        </div>
      ) : (
        <ul className="space-y-3" data-testid="tx-list">
          {filtered.map((t) => {
            const badges = getBadges(t);
            const st = evidenceStatus(t);
            const urlOk = isHttpUrl(t.evidenceUrl);
            return (
              <li key={t.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm" data-testid="tx-item">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <TypeBadge type={t.type} />
                      <span className="text-[14.5px] font-semibold text-slate-500 tabular">{t.date}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[13px] font-semibold text-slate-600">{t.method}</span>
                    </div>
                    <h3 className="mt-1.5 text-[19px] font-extrabold leading-snug text-slate-900">{t.vendor || '(거래처 없음)'}</h3>
                    {t.description ? <p className="mt-0.5 text-[15.5px] leading-snug text-slate-600">{t.description}</p> : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[13.5px] font-semibold text-slate-700">
                        {t.account}
                      </span>
                      {badges.map((b) => (
                        <BadgeChip key={b.kind} badge={b} />
                      ))}
                      {st.apportioned ? (
                        <span
                          data-badge="ratio"
                          className="inline-flex items-center rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[13.5px] font-bold text-violet-800"
                        >
                          업무비율 {st.ratio}%
                        </span>
                      ) : null}
                      {st.hasUrl ? (
                        urlOk ? (
                          <a
                            href={t.evidenceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            data-badge="evidence-url"
                            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[13.5px] font-bold text-emerald-800 underline decoration-emerald-400 underline-offset-2 hover:bg-emerald-100"
                          >
                            <Link2 size={14} className="shrink-0" />
                            <span className="truncate">증빙 링크 · {urlHost(t.evidenceUrl) || t.evidenceUrl}</span>
                          </a>
                        ) : (
                          <span data-badge="evidence-url" className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[13.5px] font-bold text-emerald-800">
                            <Link2 size={14} className="shrink-0" />
                            <span className="truncate">증빙 URL · {t.evidenceUrl}</span>
                          </span>
                        )
                      ) : null}
                      {st.hasMemo ? (
                        <span
                          data-badge="evidence-memo"
                          className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[13.5px] font-bold text-sky-800"
                        >
                          <StickyNote size={14} className="shrink-0" /> 취재 메모
                        </span>
                      ) : null}
                    </div>
                    {t.evidenceMemo ? (
                      <p className="mt-2 whitespace-pre-line rounded-xl bg-slate-50 px-3 py-2 text-[14.5px] leading-relaxed text-slate-700" data-testid="evidence-memo-text">
                        {t.evidenceMemo}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end text-right">
                    {st.apportioned ? (
                      <>
                        <div className="text-[21px] font-extrabold leading-tight text-emerald-800 tabular" data-testid="recognized-total">
                          {formatWon(st.total)}
                        </div>
                        <div className="mt-0.5 text-[12.5px] font-bold leading-snug text-violet-700 tabular">
                          인정 경비 ({st.ratio}%)
                          <br />
                          원 결제 {formatWon(st.originalTotal)}
                        </div>
                        <div className="mt-0.5 text-[13px] leading-snug text-slate-500 tabular">
                          공급가 {formatNumber(st.supply)}
                          <br />
                          부가세 {formatNumber(st.vat)}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className={`text-[21px] font-extrabold leading-tight tabular ${t.type === '수입' ? 'text-emerald-700' : 'text-slate-900'}`}>
                          {formatWon(t.total)}
                        </div>
                        <div className="mt-0.5 text-[13px] leading-snug text-slate-500 tabular">
                          공급가 {formatNumber(t.supply)}
                          <br />
                          부가세 {formatNumber(t.vat)}
                        </div>
                      </>
                    )}
                    <div className="mt-2 flex gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(t)}
                        aria-label={`${t.vendor || '거래'} 수정`}
                        className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-emerald-700"
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(t)}
                        aria-label={`${t.vendor || '거래'} 삭제`}
                        className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* 모바일: 하단 고정 + 버튼 */}
      <button
        type="button"
        onClick={onAdd}
        aria-label="거래 추가"
        className="fixed bottom-24 right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-emerald-700 text-white shadow-xl hover:bg-emerald-800 md:hidden"
        data-testid="add-tx-fab"
      >
        <Plus size={28} />
      </button>
    </div>
  );
}
