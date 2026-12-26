import { useRef } from 'react';
import {
  Plus, Upload, FileDown, Wallet, Receipt, TrendingUp, TrendingDown, ReceiptText,
  Database, Download, RotateCcw, FileUp, ArrowRight, AlertTriangle, BookOpen, FileSpreadsheet, FileText,
} from 'lucide-react';
import { formatWon, getBadges, recognizedAmounts } from '../lib/ledger.js';
import { MonthlyChart, AccountBreakdown } from './Charts.jsx';
import { TypeBadge, primaryBtn, secondaryBtn } from './ui.jsx';

function SummaryCard({ icon: Icon, label, value, sub, accent, dark, tone }) {
  const accentCls = {
    emerald: 'bg-emerald-100 text-emerald-700',
    orange: 'bg-orange-100 text-orange-700',
    sky: 'bg-sky-100 text-sky-700',
    indigo: 'bg-indigo-100 text-indigo-700',
  }[accent];

  if (dark) {
    return (
      <div className={`rounded-2xl p-4 shadow-sm sm:p-5 ${tone === 'loss' ? 'bg-rose-700 text-white' : 'bg-slate-900 text-white'}`} data-testid="card-business-income">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-white/75">
          {tone === 'loss' ? <TrendingDown size={18} /> : <TrendingUp size={18} />}
          {label}
        </div>
        <div className="mt-2 text-[22px] font-extrabold leading-tight tabular sm:text-[26px]" data-testid="value-business-income">
          {value}
        </div>
        <div className="mt-1.5 text-[13.5px] leading-snug text-white/70">{sub}</div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-2 text-[14px] font-bold text-slate-600">
        <span className={`grid h-8 w-8 place-items-center rounded-xl ${accentCls}`}>
          <Icon size={18} />
        </span>
        {label}
      </div>
      <div className="mt-2 text-[21px] font-extrabold leading-tight text-slate-900 tabular sm:text-[24px]">{value}</div>
      <div className="mt-1.5 text-[13px] leading-snug text-slate-500">{sub}</div>
    </div>
  );
}

export default function Dashboard({
  transactions, year, summary, onAdd, onGoTab, onLoadSample, onReset, onBackup, onRestoreFile, onExport, onOpenReport,
}) {
  const fileRef = useRef(null);
  const hasAny = transactions.length > 0;
  const hasYear = summary.counts.total > 0;
  const diff = summary.salesVat - summary.deductibleVat;

  const recent = [...summary.list]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 5);

  return (
    <div className="space-y-4 sm:space-y-5">
      {!hasYear ? (
        <section className="overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-sm">
          <div className="bg-linear-to-br from-emerald-700 to-teal-700 px-5 py-7 text-white sm:px-8 sm:py-9">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[13px] font-bold">
              <BookOpen size={15} /> 워니메이커스 · 414-05-69130 · 일반과세자
            </div>
            <h2 className="mt-3 text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl">
              {hasAny ? `${year}년에는 아직 거래가 없습니다` : '간편장부, 오늘부터 가볍게 시작해요'}
            </h2>
            <p className="mt-2 max-w-xl text-[15.5px] leading-relaxed text-emerald-50">
              {hasAny
                ? `다른 연도의 거래 ${transactions.length}건이 저장되어 있습니다. 연도를 바꾸거나 새 거래를 추가해 보세요.`
                : 'PC에서는 카드사·은행 엑셀(.xlsx·.csv)을 한 번에 올리고, 휴대폰에서는 합계 조회와 건별 입력을 할 수 있습니다. 회원가입·로그인 없이 이 브라우저에만 저장됩니다.'}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {!hasAny ? (
                <button type="button" onClick={onLoadSample} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[16px] font-extrabold text-emerald-800 shadow-sm hover:bg-emerald-50" data-testid="empty-load-sample">
                  <Database size={19} /> 샘플 데이터 불러오기
                </button>
              ) : null}
              <button type="button" onClick={onAdd} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/50 bg-white/10 px-4 py-2.5 text-[16px] font-bold text-white hover:bg-white/20">
                <Plus size={19} /> 첫 거래 입력하기
              </button>
              <button type="button" onClick={() => onGoTab('import')} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/50 bg-white/10 px-4 py-2.5 text-[16px] font-bold text-white hover:bg-white/20">
                <FileSpreadsheet size={19} /> 엑셀·CSV 올리기
              </button>
            </div>
          </div>
          <div className="grid gap-3 px-5 py-5 text-[14.5px] text-slate-600 sm:grid-cols-3 sm:px-8">
            <div className="flex items-start gap-2"><span className="font-extrabold text-emerald-700">1</span> 카드·은행 내역을 올리면 계정과목을 자동으로 추천합니다.</div>
            <div className="flex items-start gap-2"><span className="font-extrabold text-emerald-700">2</span> 해외결제·개인카드 이중공제 주의사항을 자동으로 표시합니다.</div>
            <div className="flex items-start gap-2"><span className="font-extrabold text-emerald-700">3</span> 국세청 간편장부 양식 엑셀로 바로 내려받을 수 있습니다.</div>
          </div>
        </section>
      ) : (
        <>
          {/* 요약 카드 */}
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4" aria-label="연도별 요약">
            <SummaryCard
              icon={Wallet}
              label="총 수입"
              value={formatWon(summary.income)}
              sub={`공급가액 기준 · 부가세 ${formatWon(summary.incomeVat)} 별도 (${summary.counts.income}건)`}
              accent="emerald"
            />
            <SummaryCard
              icon={Receipt}
              label="총 필요경비"
              value={formatWon(summary.expense)}
              sub={
                summary.apportionedCount > 0
                  ? `안분 반영 · 원 결제 공급가 ${formatWon(summary.expenseOriginal)} 중 인정 (${summary.counts.expense}건)`
                  : `공급가액 기준 · 부가세 ${formatWon(summary.expenseVat)} (${summary.counts.expense}건)`
              }
              accent="orange"
            />
            <SummaryCard
              icon={summary.businessIncome < 0 ? TrendingDown : TrendingUp}
              label="사업소득 (총수입 − 필요경비)"
              value={formatWon(summary.businessIncome)}
              sub={`${summary.businessIncome < 0 ? '결손금' : '이익'} · 부가세 제외 기준${summary.assetTotal ? ` · 고정자산 취득 ${formatWon(summary.assetTotal)} 별도` : ''}`}
              dark
              tone={summary.businessIncome < 0 ? 'loss' : 'profit'}
            />
            <SummaryCard
              icon={ReceiptText}
              label="부가세 공제 대상 매입세액"
              value={formatWon(summary.deductibleVat)}
              sub={`사업용 카드·계좌 매입분 (해외·개인카드 제외) · 매출세액 ${formatWon(summary.salesVat)}`}
              accent="sky"
            />
          </section>

          {summary.personalWarnings > 0 || summary.assetTotal > 0 ? (
            <section className="flex flex-wrap gap-2">
              {summary.personalWarnings > 0 ? (
                <button
                  type="button"
                  onClick={() => onGoTab('ledger')}
                  className="inline-flex min-h-11 w-full items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-left text-[14.5px] font-semibold text-amber-900 hover:bg-amber-100 sm:w-auto"
                >
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  <span>개인카드 국내결제 비용 {summary.personalWarnings}건 — 연말정산 간소화에서 제외 필요 (이중공제 방지)</span>
                </button>
              ) : null}
              <div className="inline-flex min-h-11 w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[14.5px] text-slate-600 sm:w-auto">
                <span>참고: 매출세액 − 매입세액 =</span> <span className="whitespace-nowrap font-bold text-slate-800 tabular">{formatWon(diff)}</span>
              </div>
            </section>
          ) : null}

          {summary.apportionedCount > 0 || summary.evidencedCount > 0 ? (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex sm:items-center sm:justify-between sm:gap-3">
              <div className="flex items-start gap-2.5">
                <FileText size={20} className="mt-0.5 shrink-0 text-emerald-700" />
                <div className="text-[14.5px] leading-relaxed text-slate-700">
                  <div className="text-[16px] font-extrabold text-slate-900">취재·소명 증빙 현황</div>
                  <div>
                    안분 적용 <strong className="text-slate-900">{summary.apportionedCount}건</strong> · 증빙 URL{' '}
                    <strong className="text-slate-900">{summary.evidenceUrlCount}건</strong> · 취재 메모{' '}
                    <strong className="text-slate-900">{summary.evidenceMemoCount}건</strong>
                  </div>
                  {summary.apportionedCount > 0 ? (
                    <div className="tabular">
                      원 결제 {formatWon(summary.expenseOriginalTotal)} → 인정 경비 {formatWon(summary.expenseTotal)} (안분 제외{' '}
                      {formatWon(summary.expenseOriginalTotal - summary.expenseTotal)})
                    </div>
                  ) : null}
                </div>
              </div>
              <button type="button" onClick={onOpenReport} className={secondaryBtn + ' mt-3 w-full sm:mt-0 sm:w-auto'} data-testid="dash-open-report">
                <FileText size={18} /> 소명 리포트 (인쇄·CSV)
              </button>
            </section>
          ) : null}

          {/* 빠른 실행 */}
          <section className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <button type="button" onClick={onAdd} className={primaryBtn + ' sm:flex-none'} data-testid="dash-add-tx">
              <Plus size={20} /> 거래 추가
            </button>
            <button type="button" onClick={() => onGoTab('import')} className={secondaryBtn + ' sm:flex-none'}>
              <Upload size={19} /> 엑셀·CSV 올리기
            </button>
            <button type="button" onClick={onExport} className={secondaryBtn + ' sm:flex-none'} data-testid="export-xlsx">
              <FileDown size={19} /> 국세청 간편장부 엑셀 내보내기
            </button>
            <button type="button" onClick={onOpenReport} className={secondaryBtn + ' sm:flex-none'} data-testid="dash-open-report-2">
              <FileText size={19} /> 소명 리포트
            </button>
          </section>
        </>
      )}

      {hasYear ? (
        <section className="grid gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-lg font-extrabold text-slate-900">{year}년 월별 수입 · 비용</h3>
              <span className="text-[13px] text-slate-500">공급가액 기준</span>
            </div>
            <div className="mt-3">
              <MonthlyChart monthly={summary.monthly} />
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-lg font-extrabold text-slate-900">계정과목별 지출 비중</h3>
              <span className="text-[13px] text-slate-500">필요경비 기준</span>
            </div>
            <div className="mt-4">
              <AccountBreakdown byAccount={summary.byAccount} total={summary.expense} />
            </div>
          </div>
        </section>
      ) : null}

      {hasYear ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-extrabold text-slate-900">최근 거래</h3>
            <button type="button" onClick={() => onGoTab('ledger')} className="inline-flex min-h-10 items-center gap-1 rounded-xl px-3 text-[14.5px] font-bold text-emerald-700 hover:bg-emerald-50">
              전체 보기 <ArrowRight size={16} />
            </button>
          </div>
          <ul className="mt-2 divide-y divide-slate-100">
            {recent.map((t) => {
              const rec = recognizedAmounts(t);
              return (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <TypeBadge type={t.type} />
                      <span className="text-[14px] font-semibold text-slate-500 tabular">{t.date}</span>
                      {rec.apportioned ? (
                        <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[12.5px] font-bold text-violet-800">
                          안분 {rec.ratio}%
                        </span>
                      ) : null}
                      {t.evidenceUrl ? (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[12.5px] font-bold text-emerald-800">🔗 증빙</span>
                      ) : null}
                      {t.evidenceMemo ? (
                        <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[12.5px] font-bold text-sky-800">📝 취재메모</span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 truncate text-[16.5px] font-bold text-slate-900">{t.vendor || '(거래처 없음)'}</div>
                    <div className="truncate text-[14px] text-slate-500">
                      {t.account}
                      {t.description ? ` · ${t.description}` : ''}
                      {getBadges(t).some((b) => b.kind === 'personal') ? ' · ⚠️ 연말정산 제외 확인' : getBadges(t).some((b) => b.kind === 'overseas') ? ' · 🌐 해외결제' : ''}
                    </div>
                  </div>
                  <div className={`shrink-0 text-right text-[18px] font-extrabold tabular ${rec.apportioned ? 'text-emerald-800' : t.type === '수입' ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {formatWon(rec.apportioned ? rec.total : t.total)}
                    {rec.apportioned ? <div className="text-[12px] font-semibold text-violet-700">원결제 {formatWon(rec.originalTotal)}</div> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {/* 데이터 관리 */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2">
          <Database size={19} className="text-slate-500" />
          <h3 className="text-lg font-extrabold text-slate-900">데이터 관리</h3>
        </div>
        <p className="mt-1 text-[14.5px] leading-relaxed text-slate-500">
          모든 자료는 로그인 없이 <strong className="font-bold text-slate-700">이 브라우저(localStorage)</strong>에만 저장됩니다. 다른 기기로 옮기거나 안전하게 보관하려면 JSON 백업을 내려받으세요.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={onLoadSample} className={secondaryBtn + ' min-h-11 text-[15px]'} data-testid="load-sample">
            <Database size={18} /> 샘플 데이터 불러오기
          </button>
          <button type="button" onClick={onBackup} className={secondaryBtn + ' min-h-11 text-[15px]'} data-testid="backup-json">
            <Download size={18} /> JSON 백업 내려받기
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className={secondaryBtn + ' min-h-11 text-[15px]'} data-testid="restore-json">
            <FileUp size={18} /> JSON 복원
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onRestoreFile(f);
            }}
          />
          <button type="button" onClick={onReset} className={secondaryBtn + ' min-h-11 border-rose-200 text-[15px] text-rose-700 hover:bg-rose-50'} data-testid="reset-all">
            <RotateCcw size={18} /> 전체 초기화
          </button>
        </div>
      </section>
    </div>
  );
}
