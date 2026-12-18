import { useEffect } from 'react';
import { X, AlertTriangle, Globe, CheckCircle2, Info } from 'lucide-react';

export function Modal({ open, onClose, title, subtitle, children, footer, maxWidth = 'max-w-2xl' }) {
  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add('modal-open');
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div className={`relative flex max-h-[94dvh] w-full ${maxWidth} flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl`}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-[14px] text-slate-500">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            <X size={22} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">{children}</div>
        {footer ? <div className="border-t border-slate-200 bg-slate-50 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, message, confirmLabel = '확인', cancelLabel = '취소', tone = 'danger', onConfirm, onCancel }) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      maxWidth="max-w-md"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base font-bold text-slate-700 hover:bg-slate-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-12 flex-1 rounded-xl px-4 text-base font-bold text-white ${
              tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <p className="whitespace-pre-line text-[17px] leading-relaxed text-slate-700">{message}</p>
    </Modal>
  );
}

const TONE_CLASS = {
  ok: 'bg-emerald-700 text-white',
  error: 'bg-rose-600 text-white',
  info: 'bg-slate-800 text-white',
};

export function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => onClose?.(), 3200);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-40 z-[45] flex justify-center px-4 md:bottom-8">
      <div className={`pointer-events-auto flex max-w-[92vw] items-start gap-2 rounded-2xl px-4 py-3 text-[15px] font-semibold shadow-xl ${TONE_CLASS[toast.tone] || TONE_CLASS.info}`}>
        {toast.tone === 'error' ? <AlertTriangle size={20} className="mt-0.5 shrink-0" /> : <CheckCircle2 size={20} className="mt-0.5 shrink-0" />}
        <span className="break-words">{toast.msg}</span>
      </div>
    </div>
  );
}

export function BadgeChip({ badge }) {
  if (badge.kind === 'overseas') {
    return (
      <span className="inline-flex items-start gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[13.5px] font-semibold leading-snug text-sky-900" data-badge="overseas">
        <Globe size={16} className="mt-0.5 shrink-0" />
        <span>{badge.text}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-start gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[13.5px] font-semibold leading-snug text-amber-900" data-badge="personal">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <span>{badge.text.replace(/^⚠️\s*/, '')}</span>
    </span>
  );
}

export function TypeBadge({ type }) {
  const cls =
    type === '수입'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : type === '고정자산'
        ? 'bg-violet-100 text-violet-800 border-violet-200'
        : 'bg-orange-100 text-orange-900 border-orange-200';
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13px] font-bold ${cls}`}>{type}</span>;
}

export function InfoBanner({ children, tone = 'info' }) {
  const cls =
    tone === 'warn'
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : tone === 'tip'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
        : 'border-sky-200 bg-sky-50 text-sky-900';
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'tip' ? CheckCircle2 : Info;
  return (
    <div className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-[15px] leading-relaxed ${cls}`}>
      <Icon size={19} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function FieldLabel({ children, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-[14px] font-bold text-slate-600">
      {children}
    </label>
  );
}

export const inputCls =
  'w-full min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[17px] text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20';

export const selectCls = inputCls + ' pr-2';

export const primaryBtn =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-[16px] font-bold text-white shadow-sm hover:bg-emerald-800 active:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50';

export const secondaryBtn =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-[16px] font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';

export const ghostBtn =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[14.5px] font-bold text-slate-600 hover:bg-slate-100';
