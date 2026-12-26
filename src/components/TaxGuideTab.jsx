import { useMemo, useState } from 'react';
import { CalendarDays, Landmark, Lightbulb, AlertTriangle, Scale, ShieldAlert, BookMarked, Info, Plane } from 'lucide-react';
import { BIZ, formatWon } from '../lib/ledger.js';
import { InfoBanner, inputCls, selectCls } from './ui.jsx';

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
          <Icon size={22} />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-[15px] text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function TaxGuideTab({ summary, year }) {
  const [rate, setRate] = useState('60');
  const [marginal, setMarginal] = useState('15');

  const calc = useMemo(() => {
    const r = Math.min(100, Math.max(0, Number(rate) || 0));
    const m = Number(marginal) || 0;
    const income = summary.income;
    const expense = summary.expense;
    const ledgerIncome = summary.businessIncome;
    const estimatedExpense = Math.round((income * r) / 100);
    const estimatedIncome = Math.max(0, income - estimatedExpense);
    const diff = estimatedIncome - ledgerIncome; // > 0 이면 간편장부가 유리
    const saving = diff > 0 ? Math.round((diff * m) / 100) : 0;
    return { r, m, income, expense, ledgerIncome, estimatedExpense, estimatedIncome, diff, saving };
  }, [rate, marginal, summary]);

  const vatNet = summary.salesVat - summary.deductibleVat;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">세무 가이드 · 시뮬레이터</h2>
        <p className="mt-1 text-[15px] text-slate-500">
          {BIZ.name}({BIZ.regNo}) · {BIZ.taxType} · 개업일 {BIZ.openDate}
        </p>
      </div>

      <InfoBanner tone="info">
        <strong>참고용 안내입니다.</strong> 세율·단순경비율·공제 요건은 개인 상황과 법령 개정에 따라 달라질 수 있습니다. 실제 신고 전에는 홈택스 안내와 세무 대리인 확인을 권합니다. 최종 신고서 제출은 원희 님이 확인한 뒤 진행합니다.
      </InfoBanner>

      {/* 부가세 일정 */}
      <Section
        icon={CalendarDays}
        title="부가가치세 일정 (일반과세자)"
        subtitle="1월과 7월이 확정신고·납부의 달입니다. 개인 일반과세자는 4월·10월에 예정고지세액을 냅니다."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-4">
            <div className="text-[13px] font-extrabold text-emerald-700">1월 1일 ~ 25일</div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">2기 확정신고 · 납부</div>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">
              전년도 <strong>10월 ~ 12월</strong> 매출·매입. 지난해 매입세액을 공제해 납부하거나 환급받습니다.
            </p>
          </div>
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/60 p-4">
            <div className="text-[13px] font-extrabold text-emerald-700">7월 1일 ~ 25일</div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">1기 확정신고 · 납부</div>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">
              같은 해 <strong>1월 ~ 6월</strong> 매출·매입.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-[13px] font-extrabold text-slate-600">4월 25일 · 10월 25일</div>
            <div className="mt-1 text-lg font-extrabold text-slate-900">예정고지세액 납부</div>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600">
              개인 일반과세자는 예정신고 의무 대신 고지서를 받아 납부합니다. (법인·직전 매출 큰 사업자는 예정신고)
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-[15px] leading-relaxed text-slate-700">
          <BookMarked size={19} className="mt-0.5 shrink-0 text-emerald-700" />
          <div>
            <strong className="font-extrabold text-emerald-800">워니메이커스 첫 부가세 신고</strong>는 개업일(2026-12-01) 이후인{' '}
            <strong>2027년 1월 25일까지</strong> 진행하는 2026년 2기 확정신고입니다. 홈택스에 등록한 사업용 신용카드(현대카드 등) 매입내역은 보통 1월 15일경부터 조회됩니다.
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-2 text-[15px] font-extrabold text-slate-800">
            <Scale size={18} className="text-slate-500" /> {year}년 장부 기준 부가세 참고 계산
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-white px-3.5 py-3">
              <div className="text-[13px] font-semibold text-slate-500">매출세액 (수입분 부가세)</div>
              <div className="mt-0.5 text-xl font-extrabold text-slate-900 tabular">{formatWon(summary.salesVat)}</div>
            </div>
            <div className="rounded-xl bg-white px-3.5 py-3">
              <div className="text-[13px] font-semibold text-slate-500">공제 대상 매입세액</div>
              <div className="mt-0.5 text-xl font-extrabold text-emerald-700 tabular">{formatWon(summary.deductibleVat)}</div>
              <div className="text-[12.5px] text-slate-500">사업용 카드·계좌 매입분 (해외·개인카드 제외)</div>
            </div>
            <div className={`rounded-xl px-3.5 py-3 ${vatNet < 0 ? 'bg-emerald-50' : 'bg-rose-50'}`}>
              <div className="text-[13px] font-semibold text-slate-500">참고 차액 (매출 − 매입)</div>
              <div className={`mt-0.5 text-xl font-extrabold tabular ${vatNet < 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                {vatNet < 0 ? `환급 예상 ${formatWon(-vatNet)}` : `납부 예상 ${formatWon(vatNet)}`}
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-[13px] leading-relaxed text-slate-500">
            ※ 실제 신고는 홈택스 사업용 신용카드 매입내역·세금계산서 발급분과 대조해 확정해야 합니다. 위 금액은 이 장부에 입력된 값만으로 계산한 참고용입니다.
          </p>
        </div>
      </Section>

      {/* 종합소득세 */}
      <Section
        icon={Landmark}
        title="5월 종합소득세 — 간편장부 vs 단순경비율"
        subtitle="직장인(근로소득) 겸업 사업자는 사업소득을 근로소득과 합산해 5월에 신고합니다."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-700">
            <div className="text-[14px] font-extrabold text-slate-900">신고 기간</div>
            <p className="mt-1">
              {year}년 귀속 종합소득세는 <strong>{year + 1}년 5월 1일 ~ 5월 31일</strong>에 신고·납부합니다. 기간이 짧아 미리 장부를 정리해 두면 좋습니다.
            </p>
            <div className="mt-2 text-[14px] font-extrabold text-slate-900">간편장부 대상</div>
            <p className="mt-1">
              직전 연도 수입금액이 업종별 기준 <strong>미만</strong>이면 간편장부 대상(복식부기 의무 없음)입니다. 워니메이커스의 <strong>정보통신업</strong>은{' '}
              <strong>1억 5천만 원 미만</strong>이 기준이고, 7,500만 원 기준은 부동산임대업·전문서비스업 등 일부 업종에 적용됩니다. 해당 연도 신규 개업 사업자도 간편장부 대상자입니다.
              이 앱의 국세청 간편장부 엑셀을 그대로 참고해 신고할 수 있습니다.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-700">
            <div className="text-[14px] font-extrabold text-slate-900">두 가지 방법</div>
            <p className="mt-1">
              <strong>① 간편장부(실제 경비)</strong> — 실제 쓴 비용을 모두 필요경비로 인정받습니다. 비용이 수입보다 많으면 <strong>결손금</strong>이 생기고, 근로소득과 통산해 세금을 돌려받거나 향후 <strong>15년간 이월 공제</strong>할 수 있습니다.
            </p>
            <p className="mt-1.5">
              <strong>② 단순경비율 추계</strong> — 수입 × 업종별 경비율로 경비를 추정합니다. 증빙이 적어도 되지만, 실제 경비가 많으면 불리하고 접대비·감가상각비 등 일부는 산입되지 않습니다.
            </p>
          </div>
        </div>

        {/* 시뮬레이터 */}
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Lightbulb size={20} className="text-emerald-700" /> 간단 비교 시뮬레이터 ({year}년 장부 기준)
          </div>
          <p className="mt-1 text-[14.5px] text-slate-600">
            아래 값은 장부의 총수입·필요경비를 그대로 씁니다. 단순경비율과 한계세율을 바꿔 보세요.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sim-rate" className="mb-1.5 block text-[14px] font-bold text-slate-600">
                단순경비율 (%)
              </label>
              <input
                id="sim-rate"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                step="0.1"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className={inputCls + ' text-right tabular'}
              />
            </div>
            <div>
              <label htmlFor="sim-marginal" className="mb-1.5 block text-[14px] font-bold text-slate-600">
                한계세율
              </label>
              <select id="sim-marginal" value={marginal} onChange={(e) => setMarginal(e.target.value)} className={selectCls}>
                <option value="6">6% (과세표준 1,400만 원 이하)</option>
                <option value="15">15% (1,400만 ~ 5,000만 원)</option>
                <option value="24">24% (5,000만 ~ 8,800만 원)</option>
                <option value="35">35% (8,800만 ~ 1.5억 원)</option>
              </select>
            </div>
          </div>
          <p className="mt-1 text-[13px] text-slate-500">기본 단순경비율 60%는 예시값입니다. 국세청 고시 업종별 단순경비율을 확인해 입력해 주세요.</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className={`rounded-2xl border-2 bg-white p-4 ${calc.diff >= 0 ? 'border-emerald-500' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-extrabold text-slate-900">① 간편장부 (실제 경비)</span>
                {calc.diff > 0 ? <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[12.5px] font-bold text-white">유리</span> : null}
              </div>
              <dl className="mt-2 space-y-1 text-[14.5px] text-slate-600">
                <div className="flex justify-between gap-2"><dt>총수입 (공급가액)</dt><dd className="font-semibold text-slate-800 tabular">{formatWon(calc.income)}</dd></div>
                <div className="flex justify-between gap-2"><dt>필요경비 (실제)</dt><dd className="font-semibold text-slate-800 tabular">{formatWon(calc.expense)}</dd></div>
              </dl>
              <div className="mt-2 border-t border-slate-200 pt-2">
                <div className="text-[13px] font-semibold text-slate-500">사업소득</div>
                <div className={`text-2xl font-extrabold tabular ${calc.ledgerIncome < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{formatWon(calc.ledgerIncome)}</div>
                {calc.ledgerIncome < 0 ? <div className="text-[13px] font-bold text-rose-600">결손금</div> : null}
              </div>
            </div>

            <div className={`rounded-2xl border-2 bg-white p-4 ${calc.diff < 0 ? 'border-emerald-500' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[15px] font-extrabold text-slate-900">② 단순경비율 추계</span>
                {calc.diff < 0 ? <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[12.5px] font-bold text-white">유리</span> : null}
              </div>
              <dl className="mt-2 space-y-1 text-[14.5px] text-slate-600">
                <div className="flex justify-between gap-2"><dt>총수입 (공급가액)</dt><dd className="font-semibold text-slate-800 tabular">{formatWon(calc.income)}</dd></div>
                <div className="flex justify-between gap-2"><dt>추정 경비 ({calc.r}%)</dt><dd className="font-semibold text-slate-800 tabular">{formatWon(calc.estimatedExpense)}</dd></div>
              </dl>
              <div className="mt-2 border-t border-slate-200 pt-2">
                <div className="text-[13px] font-semibold text-slate-500">사업소득</div>
                <div className="text-2xl font-extrabold text-slate-900 tabular">{formatWon(calc.estimatedIncome)}</div>
                <div className="text-[13px] text-slate-500">추계는 결손금이 생기지 않습니다</div>
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl bg-slate-900 px-4 py-4 text-white">
            {calc.income === 0 && calc.expense === 0 ? (
              <p className="text-[15px] leading-relaxed text-slate-200">{year}년 장부에 거래가 없어 아직 비교할 수치가 없습니다. 거래를 입력하면 자동으로 계산됩니다.</p>
            ) : calc.diff > 0 ? (
              <>
                <div className="flex items-center justify-between gap-2 text-[15px] font-semibold text-white/75">
                  <span>간편장부가 유리합니다</span>
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[12.5px] font-bold text-emerald-300">과세표준 {formatWon(calc.diff)} 낮음</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold tabular">예상 세금 절감 약 {formatWon(calc.saving)}</div>
                <p className="mt-1 text-[13.5px] leading-relaxed text-white/70">
                  한계세율 {calc.m}% 기준 단순 계산이며, 지방소득세(10%)를 포함하면 약 {formatWon(Math.round(calc.saving * 1.1))}입니다.
                  {calc.ledgerIncome < 0 ? ` 결손금 ${formatWon(-calc.ledgerIncome)}은 근로소득과 통산해 환급받거나 15년간 이월 공제할 수 있습니다.` : ''}
                </p>
              </>
            ) : calc.diff < 0 ? (
              <>
                <div className="text-[15px] font-semibold text-white/75">현재 입력 기준으로는 단순경비율 추계가 유리합니다</div>
                <div className="mt-1.5 text-2xl font-extrabold tabular">과세표준 차이 {formatWon(-calc.diff)}</div>
                <p className="mt-1 text-[13.5px] leading-relaxed text-white/70">
                  실제 경비 증빙을 더 모으면 간편장부가 유리해질 수 있습니다. 단순경비율 추계는 접대비·감가상각비 등 일부 비용을 산입하지 못합니다.
                </p>
              </>
            ) : (
              <p className="text-[15px] font-semibold text-white/85">두 방법의 사업소득이 같습니다.</p>
            )}
          </div>
        </div>
      </Section>

      {/* 여행·취재 경비 소명 요령 */}
      <Section
        icon={Plane}
        title="여행·취재 경비 소명 요령"
        subtitle="여행·맛집 취재처럼 업무와 가사가 섞인 지출을 필요경비로 방어하는 방법입니다."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-700">
            <div className="text-[14px] font-extrabold text-slate-900">🧾 세무서 소명 요구 시 내는 서류 4종</div>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5">
              <li>사업자등록증 — 미디어 콘텐츠 관련 <strong>부업종</strong>이 들어간 정정본</li>
              <li>실제 발행 결과물 — 결제일과 맞는 블로그 글·영상 <strong>URL + 화면 캡처</strong> (수익화 링크 노출)</li>
              <li>취재 일지 — 날짜·장소·목적·작성한 콘텐츠 목록 (장부의 <strong>소명 리포트</strong>로 바로 출력)</li>
              <li>영수증 + 안분 계산표 — 전체 금액에서 <strong>본인(업무) 몫</strong>만 나눈 계산 근거</li>
            </ol>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[15px] leading-relaxed text-slate-700">
            <div className="text-[14px] font-extrabold text-slate-900">✅ 인정 확률을 높이는 5가지</div>
            <ul className="mt-1.5 space-y-1.5">
              <li>
                <strong>① 부업종 먼저 추가</strong> — 홈택스 개인사업자등록 정정신고로{' '}
                <strong>미디어 콘텐츠 창작업(921505·과세)</strong> 또는 1인 미디어 콘텐츠 창작자(940306·면세)를 넣어요. 현재 주업종은 정보통신업(722000)뿐입니다.
              </li>
              <li>
                <strong>② 결제할 때부터 카드 분리</strong> — 가족 식사·추가 인원은 개인카드, 취재 본인 몫만 사업용 카드로.
              </li>
              <li>
                <strong>③ 수익화 연결 흔적</strong> — 단순 일기가 아니라 애드포스트·쿠팡 파트너스·숙소 제휴 링크가 붙은 리뷰 글로 발행합니다.
              </li>
              <li>
                <strong>④ 주유·숙박은 숫자로</strong> — 주유는 출장 경로(km) + 영수증, 숙박은 본인 몫만 <strong>안분</strong>. 일반 승용차 주유는 부가세 공제 대상이 아닙니다.
              </li>
              <li>
                <strong>⑤ 거래마다 증빙 미리 묶기</strong> — 장부 거래에 <strong>증빙 URL·취재 메모·업무 비율(%)</strong>을 붙여 두면 1~2년 뒤에도 바로 뽑을 수 있어요.
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-[14.5px] text-slate-700">
          <span className="font-extrabold text-emerald-800">{year}년 장부 소명 현황</span>
          <span>안분 적용 <strong className="text-slate-900">{summary.apportionedCount}건</strong></span>
          <span>·</span>
          <span>증빙 URL <strong className="text-slate-900">{summary.evidenceUrlCount}건</strong></span>
          <span>·</span>
          <span>취재 메모 <strong className="text-slate-900">{summary.evidenceMemoCount}건</strong></span>
          <span className="text-[13.5px] text-slate-500">(거래내역 탭의 ‘소명 리포트’에서 인쇄·CSV로 출력)</span>
        </div>

        <p className="mt-3 text-[13.5px] leading-relaxed text-slate-500">
          ※ 가족 동반 여행에서는 가족 몫 식비·추가 인원 숙박비를 빼고 <strong>본인 취재 몫</strong>만 잡습니다. 주된 목적이 가사(가족 여행)라면 금액이 같아도 부인될 수 있고 가산세 위험이 있으니,
          블로그 수익이 취재비를 웃돌기 전에는 AI·서버·도메인 같은 100% 인정 경비 중심으로 넣는 편이 안전합니다.
        </p>
      </Section>

      {/* 원희 님 맞춤 체크 */}
      <Section
        icon={ShieldAlert}
        title="이중공제 · 신고 전 체크리스트"
        subtitle={`${year}년 장부에 입력된 내용을 기준으로 자동 점검한 결과입니다.`}
      >
        <ul className="space-y-2.5 text-[15px] leading-relaxed text-slate-700">
          <li className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-3">
            <AlertTriangle size={19} className="mt-0.5 shrink-0 text-amber-700" />
            <div>
              <strong className="font-extrabold text-amber-900">개인 카드 + 국내결제 + 비용 {summary.personalWarnings}건</strong>
              {' '}— 이 비용은 연말정산 간소화(카드 소득공제)에서 빼야 사업 경비와 이중공제를 피할 수 있습니다. (장부 비고에 ⚠️ 배지로 표시됩니다.)
            </div>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/60 px-3.5 py-3">
            <Info size={19} className="mt-0.5 shrink-0 text-sky-700" />
            <div>
              <strong className="font-extrabold text-sky-900">해외결제 {summary.overseasCount}건</strong>
              {' '}— 연말정산 카드 소득공제 대상이 아니므로 중복 걱정이 없고, 부가세 매입세액 공제에서도 제외됩니다.
            </div>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <BookMarked size={19} className="mt-0.5 shrink-0 text-slate-600" />
            <div>
              <strong className="font-extrabold text-slate-900">고정자산 {summary.counts.asset}건 · {formatWon(summary.assetTotal)}</strong>
              {' '}— 취득가액 전액을 필요경비로 넣지 않고, 감가상각(또는 업무용승용차 외 비품은 내용연수)으로 나누어 경비 처리합니다. 간편장부의 ‘고정자산 증감’에 기록됩니다.
            </div>
          </li>
          <li className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
            <Landmark size={19} className="mt-0.5 shrink-0 text-slate-600" />
            <div>
              <strong className="font-extrabold text-slate-900">홈택스 사업용 신용카드 · 계좌 등록 유지</strong>
              {' '}— 카드사·은행 파일을 이 장부에 올린 내역과 홈택스 조회분이 다르면 누락된 매입세액이 있을 수 있습니다. 신고 전에 홈택스 ‘사업용 신용카드 사용내역’과 한 번 대조해 보세요.
            </div>
          </li>
        </ul>
      </Section>

      <p className="px-1 pb-2 text-center text-[13px] text-slate-400">
        워니 간편장부 · {BIZ.name} · 모든 데이터는 이 브라우저에만 저장됩니다.
      </p>
    </div>
  );
}
