import { ACCOUNT_COLORS, formatWon } from '../lib/ledger.js';

export function MonthlyChart({ monthly }) {
  const max = Math.max(1, ...monthly.flatMap((m) => [m.income, m.expense]));
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[13px] font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-emerald-500" /> 수입
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-orange-400" /> 비용
          </span>
        </div>
        <span className="text-[12.5px] text-slate-500 tabular">최대 {formatWon(max)}</span>
      </div>

      <div className="mt-3 flex h-52 items-end gap-[3px] sm:gap-2" role="img" aria-label={`월별 수입·비용 막대 차트. 최대 금액 ${formatWon(max)}`}>
        {monthly.map((m) => {
          const ih = m.income > 0 ? Math.max(3, (m.income / max) * 100) : 0;
          const eh = m.expense > 0 ? Math.max(3, (m.expense / max) * 100) : 0;
          const active = m.income > 0 || m.expense > 0 || m.asset > 0;
          return (
            <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <div className="flex h-40 w-full items-end justify-center gap-[2px] sm:gap-1">
                <div
                  title={`${m.month}월 수입 ${formatWon(m.income)}`}
                  className={`w-[42%] max-w-5 rounded-t-md ${m.income > 0 ? 'bg-emerald-500' : 'bg-transparent'}`}
                  style={{ height: `${ih}%` }}
                />
                <div
                  title={`${m.month}월 비용 ${formatWon(m.expense)}`}
                  className={`w-[42%] max-w-5 rounded-t-md ${m.expense > 0 ? 'bg-orange-400' : 'bg-transparent'}`}
                  style={{ height: `${eh}%` }}
                />
              </div>
              <span className={`text-[12.5px] tabular ${active ? 'font-bold text-slate-700' : 'text-slate-400'}`}>
                {m.month}
              </span>
            </div>
          );
        })}
      </div>

      <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
        <summary className="cursor-pointer select-none text-[14.5px] font-bold text-slate-700">월별 숫자로 보기</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[420px] text-[14px]">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="py-1.5 pr-2 font-semibold">월</th>
                <th className="py-1.5 pr-2 text-right font-semibold">수입</th>
                <th className="py-1.5 pr-2 text-right font-semibold">비용</th>
                <th className="py-1.5 text-right font-semibold">차이</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {monthly.map((m) => (
                <tr key={m.month} className="border-t border-slate-200/70">
                  <td className="py-1.5 pr-2 font-semibold text-slate-700">{m.month}월</td>
                  <td className="py-1.5 pr-2 text-right">{m.income ? formatWon(m.income) : '-'}</td>
                  <td className="py-1.5 pr-2 text-right">{m.expense ? formatWon(m.expense) : '-'}</td>
                  <td className={`py-1.5 text-right font-semibold ${m.income - m.expense < 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                    {m.income || m.expense ? formatWon(m.income - m.expense) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export function AccountBreakdown({ byAccount, total }) {
  if (!byAccount.length) {
    return (
      <div className="flex h-full min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-8 text-center text-[15px] text-slate-500">
        이 해에 기록된 비용이 없습니다.
      </div>
    );
  }
  return (
    <ul className="space-y-3.5">
      {byAccount.map((r, i) => {
        const color = ACCOUNT_COLORS[i % ACCOUNT_COLORS.length];
        return (
          <li key={r.account}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-[15.5px] font-semibold text-slate-800">
                <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
                <span className="truncate">{r.account}</span>
                <span className="shrink-0 text-[13px] font-medium text-slate-500">{r.count}건</span>
              </span>
              <span className="shrink-0 text-[15.5px] font-bold text-slate-900 tabular">
                {formatWon(r.amount)}
                <span className="ml-1.5 text-[13px] font-semibold text-slate-500">{r.share.toFixed(1)}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${Math.max(r.share, 1.5)}%`, background: color }} />
            </div>
          </li>
        );
      })}
      <li className="border-t border-slate-200 pt-3 text-right text-[14px] font-semibold text-slate-500">
        필요경비 합계 <span className="ml-1 text-[15.5px] font-extrabold text-slate-900 tabular">{formatWon(total)}</span>
      </li>
    </ul>
  );
}
