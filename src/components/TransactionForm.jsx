import { useEffect, useMemo, useState } from 'react';
import { Save, X } from 'lucide-react';
import {
  METHODS, TYPES, accountsForType, formatWon, getBadges, isValidISODate, parseAmountStrict,
  roundWon, todayISO, vatFromSupply,
} from '../lib/ledger.js';
import { Modal, FieldLabel, BadgeChip, inputCls, selectCls, primaryBtn, secondaryBtn } from './ui.jsx';

const VAT_MODE_LABELS = [
  { key: 'auto', label: '자동 10%' },
  { key: 'zero', label: '면세 · 0원' },
  { key: 'manual', label: '직접입력' },
];

function initForm(initial) {
  if (!initial) {
    return {
      date: todayISO(),
      type: '비용',
      vendor: '',
      description: '',
      method: '사업용 신용카드',
      account: '지급수수료(AI·서버)',
      supply: '',
      vatMode: 'auto',
      vat: '0',
      overseas: false,
    };
  }
  let vatMode = 'manual';
  if ((Number(initial.vat) || 0) === 0) vatMode = 'zero';
  else if ((Number(initial.vat) || 0) === vatFromSupply(initial.supply)) vatMode = 'auto';
  return {
    date: initial.date || todayISO(),
    type: initial.type || '비용',
    vendor: initial.vendor || '',
    description: initial.description || '',
    method: initial.method || '사업용 신용카드',
    account: initial.account || '지급수수료(AI·서버)',
    supply: String(initial.supply ?? ''),
    vatMode,
    vat: String(initial.vat ?? '0'),
    overseas: !!initial.overseas,
  };
}

export default function TransactionForm({ open, initial, extraAccounts = [], onClose, onSave }) {
  const [form, setForm] = useState(() => initForm(initial));
  const [customAccount, setCustomAccount] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(initForm(initial));
    const opts = accountsForType(initial?.type || '비용', extraAccounts);
    setCustomAccount(initial?.account && !opts.includes(initial.account) ? initial.account : '');
    setError('');
  }, [open, initial]); // eslint-disable-line react-hooks/exhaustive-deps

  const accountOptions = useMemo(() => accountsForType(form.type, extraAccounts), [form.type, extraAccounts]);
  const isCustom = form.account === '__custom__';
  const effectiveAccount = isCustom ? customAccount.trim() || '기타경비' : form.account;

  const supplyNum = parseAmountStrict(form.supply);
  const vatNum =
    form.overseas || form.vatMode === 'zero'
      ? 0
      : form.vatMode === 'auto'
        ? vatFromSupply(supplyNum ?? 0)
        : parseAmountStrict(form.vat) ?? 0;
  const total = roundWon(supplyNum ?? 0) + roundWon(vatNum);

  const badges = getBadges({ type: form.type, method: form.method, overseas: form.overseas });

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const handleTypeChange = (type) => {
    setForm((f) => {
      const nextOpts = accountsForType(type, extraAccounts);
      let account = f.account;
      if (account === '__custom__') account = type === '수입' ? '매출' : '지급수수료(AI·서버)';
      else if (!nextOpts.includes(account)) {
        account = type === '수입' ? '매출' : type === '고정자산' ? '비품·장비(고정자산)' : '지급수수료(AI·서버)';
      }
      return { ...f, type, account };
    });
    if (type === '수입') setCustomAccount('');
  };

  const handleOverseas = (checked) => {
    setForm((f) => ({
      ...f,
      overseas: checked,
      vatMode: checked ? 'zero' : f.vatMode === 'zero' ? 'auto' : f.vatMode,
    }));
  };

  const handleVatMode = (mode) => {
    if (mode === 'manual') {
      const cur = form.overseas ? 0 : form.vatMode === 'auto' ? vatFromSupply(supplyNum ?? 0) : parseAmountStrict(form.vat) ?? 0;
      set({ vatMode: 'manual', vat: String(cur) });
    } else {
      set({ vatMode: mode });
    }
  };

  const handleAccountSelect = (value) => {
    if (value === '__custom__') {
      set({ account: '__custom__' });
      setCustomAccount((prev) => prev || '');
    } else {
      set({ account: value });
    }
  };

  const handleSubmit = (e) => {
    e?.preventDefault?.();
    if (!isValidISODate(form.date)) {
      setError('거래일자를 선택해 주세요.');
      return;
    }
    if (!form.vendor.trim() && !form.description.trim()) {
      setError('거래처 또는 내용(적요)을 입력해 주세요.');
      return;
    }
    if (supplyNum == null) {
      setError('공급가액을 숫자로 입력해 주세요.');
      return;
    }
    if (form.vatMode === 'manual' && !form.overseas && parseAmountStrict(form.vat) == null) {
      setError('부가세를 숫자로 입력해 주세요.');
      return;
    }

    const vatMode = form.overseas ? 'zero' : form.vatMode;
    const vat = roundWon(vatNum);
    const supply = roundWon(supplyNum);
    onSave({
      ...(initial || {}),
      date: form.date,
      type: form.type,
      vendor: form.vendor.trim(),
      description: form.description.trim(),
      method: form.method,
      account: effectiveAccount,
      supply,
      vat,
      total: supply + vat,
      overseas: form.overseas,
      vatMode,
    });
  };

  const chip = (active) =>
    `min-h-12 rounded-xl border px-2 py-2 text-[15.5px] font-bold transition-colors ${
      active
        ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
    }`;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? '거래 수정' : '거래 추가'}
      subtitle="부가세는 공급가액의 10%로 자동 계산됩니다. 해외결제·면세는 0원으로 바꿀 수 있어요."
      footer={
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={secondaryBtn + ' flex-1'}>
            <X size={18} /> 취소
          </button>
          <button type="submit" form="tx-form" className={primaryBtn + ' flex-[1.6]'}>
            <Save size={18} /> {initial ? '수정 저장' : '장부에 저장'}
          </button>
        </div>
      }
    >
      <form id="tx-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error ? (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[15px] font-semibold text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="tx-date">거래일자</FieldLabel>
            <input id="tx-date" type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} className={inputCls + ' tabular'} />
          </div>
          <div>
            <FieldLabel>구분</FieldLabel>
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="거래 구분">
              {TYPES.map((t) => (
                <button key={t} type="button" aria-pressed={form.type === t} onClick={() => handleTypeChange(t)} className={chip(form.type === t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="tx-vendor">거래처</FieldLabel>
            <input
              id="tx-vendor"
              type="text"
              value={form.vendor}
              onChange={(e) => set({ vendor: e.target.value })}
              placeholder="예: OPENAI, GABIA, 구글 플레이 정산"
              className={inputCls}
              autoComplete="off"
            />
          </div>
          <div>
            <FieldLabel htmlFor="tx-desc">내용 (적요)</FieldLabel>
            <input
              id="tx-desc"
              type="text"
              value={form.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="예: ChatGPT Plus 구독"
              className={inputCls}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <FieldLabel htmlFor="tx-account">계정과목</FieldLabel>
            <select id="tx-account" value={isCustom ? '__custom__' : form.account} onChange={(e) => handleAccountSelect(e.target.value)} className={selectCls}>
              {accountOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
              <option value="__custom__">＋ 직접 입력…</option>
            </select>
            {isCustom ? (
              <input
                type="text"
                aria-label="직접 입력 계정과목"
                value={customAccount}
                onChange={(e) => setCustomAccount(e.target.value)}
                placeholder="계정과목 직접 입력"
                className={inputCls + ' mt-2'}
              />
            ) : null}
          </div>
          <div>
            <FieldLabel>결제수단</FieldLabel>
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="결제수단">
              {METHODS.map((m) => (
                <button key={m} type="button" aria-pressed={form.method === m} onClick={() => set({ method: m })} className={chip(form.method === m)}>
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="tx-supply">공급가액 (원)</FieldLabel>
            <input
              id="tx-supply"
              type="text"
              inputMode="numeric"
              value={form.supply}
              onChange={(e) => set({ supply: e.target.value })}
              placeholder="예: 20000"
              className={inputCls + ' text-right font-bold tabular'}
              autoComplete="off"
            />
          </div>
          <div>
            <FieldLabel htmlFor="tx-vat">부가세 (원)</FieldLabel>
            <input
              id="tx-vat"
              type="text"
              inputMode="numeric"
              value={form.vatMode === 'manual' && !form.overseas ? form.vat : String(vatNum)}
              readOnly={form.vatMode !== 'manual' || form.overseas}
              onChange={(e) => set({ vat: e.target.value })}
              className={inputCls + ' text-right font-bold tabular ' + (form.vatMode !== 'manual' || form.overseas ? 'bg-slate-100 text-slate-600' : '')}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="부가세 계산 방식">
          {VAT_MODE_LABELS.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={form.vatMode === m.key}
              disabled={form.overseas && m.key === 'auto'}
              onClick={() => handleVatMode(m.key)}
              className={`min-h-10 rounded-full border px-3.5 py-1.5 text-[14.5px] font-bold ${
                form.vatMode === m.key
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40'
              }`}
            >
              {m.label}
            </button>
          ))}
          {form.overseas ? <span className="text-[13.5px] font-semibold text-sky-700">해외결제 → 부가세 0원</span> : null}
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3.5 text-white">
          <span className="text-[15px] font-semibold text-slate-300">합계 (공급가액 + 부가세)</span>
          <span className="text-2xl font-extrabold tabular" data-testid="form-total">
            {formatWon(total)}
          </span>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3">
          <input type="checkbox" checked={form.overseas} onChange={(e) => handleOverseas(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-sky-700" />
          <span className="min-w-0">
            <span className="block text-[16px] font-bold text-slate-800">해외결제 (달러 / 외화)</span>
            <span className="block text-[13.5px] leading-relaxed text-slate-600">
              체크하면 부가세를 0원으로 하고 매입세액 공제 대상에서 제외합니다. 연말정산 카드 소득공제 대상도 아닙니다.
            </span>
          </span>
        </label>

        {badges.length ? (
          <div className="flex flex-col gap-2" aria-live="polite">
            {badges.map((b) => (
              <BadgeChip key={b.kind} badge={b} />
            ))}
          </div>
        ) : null}
      </form>
    </Modal>
  );
}
