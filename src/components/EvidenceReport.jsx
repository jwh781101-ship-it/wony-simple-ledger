import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import {
  BIZ, buildEvidenceCsv, evidenceRows, formatWon, isHttpUrl, summarize, todayISO,
} from '../lib/ledger.js';
import { Modal, primaryBtn, secondaryBtn } from './ui.jsx';

export default function EvidenceReport({ open, onClose, transactions, year }) {
  const rows = useMemo(() => evidenceRows(transactions, year), [transactions, year]);
  const summary = useMemo(() => summarize(transactions, year), [transactions, year]);

  const totals = useMemo(() => {
    let original = 0;
    let recognized = 0;
    let supply = 0;
    let vat = 0;
    for (const r of rows) {
      if (r.type === '수입') continue;
      original += r.originalTotal;
      recognized += r.recognizedTotal;
      supply += r.recognizedSupply;
      vat += r.recognizedVat;
    }
    return { original, recognized, supply, vat, pruned: original - recognized };
  }, [rows]);

  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add('evidence-report-open');
    return () => document.body.classList.remove('evidence-report-open');
  }, [open]);

  if (!open) return null;

  const handleCsv = () => {
    const csv = `\uFEFF${buildEvidenceCsv(transactions, year)}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `워니메이커스_취재증빙_안분계산표_${year}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handlePrint = () => {
    window.print();
  };

  const reportBody = (onlyPrint = false) => (
    <div className={onlyPrint ? '' : 'space-y-4'}>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed">
        <div className="text-[17px] font-extrabold text-slate-900">
          {onlyPrint ? `취재·소명 증빙 및 안분 계산표 (${year}년 귀속)` : `${BIZ.name} · ${BIZ.regNo} · 대표 ${BIZ.ceo}`}
        </div>
        {onlyPrint ? <div className="mt-0.5">상호: {BIZ.name} · 사업자등록번호: {BIZ.regNo} · 대표자: {BIZ.ceo} · 개업일: {BIZ.openDate}</div> : null}
        <div className="mt-1 text-slate-600">
          소명 대상 <strong className="text-slate-800">{rows.length}건</strong> · 안분 적용{' '}
          <strong className="text-slate-800">{summary.apportionedCount}건</strong> · 증빙 URL{' '}
          <strong className="text-slate-800">{summary.evidenceUrlCount}건</strong> · 취재 메모{' '}
          <strong className="text-slate-800">{summary.evidenceMemoCount}건</strong>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[14.5px]">
          <span className="rounded-full border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700 tabular">
            원 결제 {formatWon(totals.original)}
          </span>
          <span aria-hidden="true" className="text-slate-400">→</span>
          <span className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 font-bold text-emerald-800 tabular">
            인정 경비 {formatWon(totals.recognized)}
          </span>
          {totals.pruned > 0 ? (
            <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 font-semibold text-violet-800 tabular">
              안분 제외 {formatWon(totals.pruned)}
            </span>
          ) : null}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-[15px] text-slate-500">
          {year}년에는 소명 대상 비용·고정자산 거래가 없습니다.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className={`w-full text-left ${onlyPrint ? 'text-[11.5px]' : 'min-w-[820px] text-[14px]'}`} data-testid="evidence-report-table">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="whitespace-nowrap px-3 py-2 font-bold">일자</th>
                <th className="px-3 py-2 font-bold">거래처 · 내용</th>
                <th className="whitespace-nowrap px-3 py-2 font-bold">계정과목</th>
                <th className="whitespace-nowrap px-3 py-2 text-right font-bold">업무비율</th>
                <th className="whitespace-nowrap px-3 py-2 text-right font-bold">원결제액</th>
                <th className="whitespace-nowrap px-3 py-2 text-right font-bold">인정경비액</th>
                <th className="px-3 py-2 font-bold">증빙 URL · 취재 메모</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const isIncome = r.type === '수입';
                return (
                  <tr key={`${r.date}-${r.vendor}-${i}`} className="border-t border-slate-200 align-top">
                    <td className="whitespace-nowrap px-3 py-2 font-semibold text-slate-700 tabular">{r.date}</td>
                    <td className="px-3 py-2">
                      <div className="font-bold text-slate-900">
                        {r.vendor || '(거래처 없음)'}{' '}
                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11.5px] font-semibold text-slate-600">{r.type}</span>
                      </div>
                      {r.description ? <div className="text-slate-600">{r.description}</div> : null}
                    </td>
                    <td className="px-3 py-2 text-slate-700">
                      {r.account}
                      <div className="text-[12px] text-slate-500">{r.method}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-bold tabular text-violet-800">
                      {isIncome ? '-' : `${r.ratio}%`}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-right tabular text-slate-700">{formatWon(r.originalTotal)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right font-extrabold tabular text-emerald-800">
                      {isIncome ? '-' : formatWon(r.recognizedTotal)}
                    </td>
                    <td className="px-3 py-2">
                      {r.evidenceUrl ? (
                        isHttpUrl(r.evidenceUrl) ? (
                          <a href={r.evidenceUrl} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-emerald-700 underline decoration-emerald-400 underline-offset-2">
                            {r.evidenceUrl}
                          </a>
                        ) : (
                          <span className="break-all font-semibold text-slate-700">{r.evidenceUrl}</span>
                        )
                      ) : null}
                      {r.evidenceMemo ? <div className="mt-1 whitespace-pre-line text-slate-700">{r.evidenceMemo}</div> : null}
                      {!r.evidenceUrl && !r.evidenceMemo ? <span className="text-slate-400">증빙 미첨부</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-extrabold text-slate-900">
              <tr>
                <td className="px-3 py-2" colSpan={3}>합계 (비용·고정자산, 수입 제외)</td>
                <td className="px-3 py-2" />
                <td className="whitespace-nowrap px-3 py-2 text-right tabular">{formatWon(totals.original)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular text-emerald-800">{formatWon(totals.recognized)}</td>
                <td className="px-3 py-2 text-[12.5px] font-semibold text-slate-600">
                  인정 공급가액 {formatWon(totals.supply)} · 인정 부가세 {formatWon(totals.vat)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-[13.5px] leading-relaxed text-sky-900">
        <strong className="font-extrabold">※ 인정경비액</strong> = 원 결제액 × 업무비율(%). 간편장부·세금계산용 금액은 공급가액 기준(인정 공급가액)으로 안분 반영됩니다.
        증빙 4종 세트: ① 사업자등록증(부업종 포함) ② 발행 결과물 URL·화면 캡처 ③ 취재 일지(이 표) ④ 영수증 + 안분 계산표.
        작성일 {todayISO()}.
      </div>
    </div>
  );

  const printPortal = createPortal(
    <div className="evidence-print-only">
      <div style={{ marginBottom: 10 }}>{reportBody(true)}</div>
    </div>,
    document.body,
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={`취재·소명 증빙 리포트 (${year}년)`}
        subtitle="세무서 해명자료 요청 때 이 화면을 인쇄(PDF 저장)하거나 CSV로 바로 제출할 수 있습니다."
        maxWidth="max-w-5xl"
        footer={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handlePrint} className={secondaryBtn + ' min-h-11 flex-1 whitespace-nowrap px-3 text-[15px] sm:flex-none'} data-testid="report-print">
              <Printer size={18} /> 인쇄 · PDF 저장
            </button>
            <button type="button" onClick={handleCsv} className={secondaryBtn + ' min-h-11 flex-1 whitespace-nowrap px-3 text-[15px] sm:flex-none'} data-testid="report-csv">
              <Download size={18} /> CSV 내려받기
            </button>
            <button type="button" onClick={onClose} className={primaryBtn + ' ml-auto min-h-11 whitespace-nowrap px-4 text-[15px]'}>
              <X size={18} /> 닫기
            </button>
          </div>
        }
      >
        <div className="no-print">{reportBody(false)}</div>
      </Modal>
      {printPortal}
    </>
  );
}
