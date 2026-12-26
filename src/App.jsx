import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen, LayoutDashboard, FileSpreadsheet, Landmark, ChevronLeft, ChevronRight,
} from 'lucide-react';
import {
  APP_NAME, BIZ, availableYears, dedupeKey, newId, normalizeTransaction, sampleTransactions,
  summarize, todayISO,
} from './lib/ledger.js';
import { exportLedgerWorkbook } from './lib/excel.js';
import Dashboard from './components/Dashboard.jsx';
import LedgerTab from './components/LedgerTab.jsx';
import ImportTab from './components/ImportTab.jsx';
import TaxGuideTab from './components/TaxGuideTab.jsx';
import TransactionForm from './components/TransactionForm.jsx';
import EvidenceReport from './components/EvidenceReport.jsx';
import { ConfirmModal, Toast } from './components/ui.jsx';

const STORAGE_KEY = 'wony-simple-ledger-v1';

const TABS = [
  { key: 'dashboard', label: '대시보드', short: '대시보드', icon: LayoutDashboard },
  { key: 'ledger', label: '거래내역', short: '장부', icon: BookOpen },
  { key: 'import', label: '엑셀 업로드', short: '엑셀', icon: FileSpreadsheet },
  { key: 'tax', label: '세무 가이드', short: '세무', icon: Landmark },
];

function loadTransactions() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    const arr = Array.isArray(data) ? data : data?.transactions;
    if (!Array.isArray(arr)) return [];
    return arr.filter((t) => t && typeof t === 'object' && t.date).map((t) => normalizeTransaction(t));
  } catch (e) {
    console.warn('저장된 장부를 읽지 못했습니다.', e);
    return [];
  }
}

function pickInitialYear(tx) {
  if (!tx.length) return 2026;
  const ys = tx
    .map((t) => Number(String(t.date).slice(0, 4)))
    .filter((y) => y >= 2000 && y <= 2100)
    .sort((a, b) => b - a);
  return ys[0] || 2026;
}

export default function App() {
  const [transactions, setTransactions] = useState(loadTransactions);
  const [year, setYear] = useState(() => pickInitialYear(loadTransactions()));
  const [tab, setTab] = useState('dashboard');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  // localStorage 저장
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ app: 'wony-simple-ledger', version: 1, savedAt: new Date().toISOString(), transactions }),
      );
    } catch (e) {
      console.warn('장부 저장 실패', e);
    }
  }, [transactions]);

  const showToast = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone, id: Date.now() });
  }, []);

  const summary = useMemo(() => summarize(transactions, year), [transactions, year]);

  const years = useMemo(() => [...new Set([year, ...availableYears(transactions)])].sort((a, b) => b - a), [year, transactions]);

  const extraAccounts = useMemo(() => {
    const s = new Set();
    for (const t of transactions) if (t.account) s.add(t.account);
    return [...s].sort();
  }, [transactions]);

  const changeTab = (k) => {
    setTab(k);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0 });
  };

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (tx) => {
    setEditing(tx);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const handleSave = (tx) => {
    const normalized = normalizeTransaction(tx);
    const exists = transactions.some((t) => t.id === normalized.id);
    setTransactions((prev) => (exists ? prev.map((t) => (t.id === normalized.id ? normalized : t)) : [...prev, normalized]));
    changeTab('ledger');
    closeForm();
    showToast(exists ? '거래를 수정했습니다.' : '거래를 저장했습니다.');
  };

  const handleDelete = (tx) => {
    setConfirm({
      title: '거래 삭제',
      message: `${tx.date} · ${tx.vendor || tx.description || '거래'}\n${Number(tx.total || 0).toLocaleString('ko-KR')}원 거래를 삭제할까요?`,
      confirmLabel: '삭제',
      tone: 'danger',
      onConfirm: () => {
        setTransactions((prev) => prev.filter((t) => t.id !== tx.id));
        showToast('거래를 삭제했습니다.');
      },
    });
  };

  const handleAddImported = (rows) => {
    const existing = new Set(transactions.map(dedupeKey));
    const now = new Date().toISOString();
    const newOnes = [];
    let duplicates = 0;
    let firstYear = null;
    for (const r of rows) {
      const key = dedupeKey(r);
      if (existing.has(key)) {
        duplicates += 1;
        continue;
      }
      existing.add(key);
      const t = normalizeTransaction({ ...r, id: newId(), createdAt: now });
      if (!firstYear) firstYear = Number(String(t.date).slice(0, 4));
      newOnes.push(t);
    }
    if (newOnes.length) {
      setTransactions((prev) => [...prev, ...newOnes]);
      if (firstYear) setYear(firstYear);
    }
    changeTab('ledger');
    return { added: newOnes.length, duplicates };
  };

  const handleLoadSample = () => {
    const doLoad = () => {
      setTransactions(sampleTransactions());
      setYear(2026);
      changeTab('dashboard');
      showToast('샘플 데이터 15건을 불러왔습니다.');
    };
    if (transactions.length) {
      setConfirm({
        title: '샘플 데이터 불러오기',
        message: `현재 저장된 거래 ${transactions.length}건이 샘플 데이터 15건으로 바뀝니다.\n계속할까요? (필요하면 먼저 JSON 백업을 받아 두세요)`,
        confirmLabel: '불러오기',
        tone: 'primary',
        onConfirm: doLoad,
      });
    } else {
      doLoad();
    }
  };

  const handleReset = () => {
    setConfirm({
      title: '전체 초기화',
      message: `저장된 거래 ${transactions.length}건을 모두 지웁니다. 되돌릴 수 없습니다.\n계속할까요?`,
      confirmLabel: '전체 삭제',
      tone: 'danger',
      onConfirm: () => {
        setTransactions([]);
        setYear(2026);
        changeTab('dashboard');
        showToast('모든 거래를 초기화했습니다.', 'info');
      },
    });
  };

  const handleBackup = () => {
    try {
      const payload = {
        app: 'wony-simple-ledger',
        version: 1,
        business: BIZ,
        exportedAt: new Date().toISOString(),
        transactions,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `워니간편장부_백업_${todayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`거래 ${transactions.length}건을 JSON으로 백업했습니다.`);
    } catch (e) {
      showToast('백업 파일을 만들지 못했습니다.', 'error');
    }
  };

  const handleRestoreFile = async (file) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const arr = Array.isArray(data) ? data : data?.transactions;
      if (!Array.isArray(arr)) throw new Error('형식이 올바르지 않습니다.');
      const restored = arr.filter((t) => t && typeof t === 'object' && t.date).map((t) => normalizeTransaction(t));
      if (!restored.length) throw new Error('복원할 거래가 없습니다.');
      setConfirm({
        title: 'JSON 백업 복원',
        message: `백업 파일의 거래 ${restored.length}건으로 현재 거래 ${transactions.length}건을 바꿉니다.\n계속할까요?`,
        confirmLabel: '복원',
        tone: 'primary',
        onConfirm: () => {
          setTransactions(restored);
          setYear(pickInitialYear(restored));
          changeTab('dashboard');
          showToast(`거래 ${restored.length}건을 복원했습니다.`);
        },
      });
    } catch (e) {
      showToast(`백업 파일을 읽지 못했습니다: ${e?.message || e}`, 'error');
    }
  };

  const handleExport = () => {
    if (summary.counts.total === 0) {
      showToast(`${year}년에 내보낼 거래가 없습니다.`, 'error');
      return;
    }
    try {
      const filename = exportLedgerWorkbook(transactions, year);
      showToast(`‘${filename}’ 파일을 내려받았습니다.`);
    } catch (e) {
      console.error(e);
      showToast('엑셀 파일을 만들지 못했습니다.', 'error');
    }
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/92 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-700 text-white shadow-sm">
              <BookOpen size={23} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[19px] font-extrabold leading-tight tracking-tight text-slate-900 sm:text-[21px]">{APP_NAME}</h1>
                <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[12px] font-bold text-emerald-700 sm:inline-flex">
                  워니메이커스
                </span>
              </div>
              <p className="truncate text-[12.5px] leading-tight text-slate-500 sm:text-[13px]">
                사업자 {BIZ.regNo}
                <span className="hidden sm:inline"> · {BIZ.taxType}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm" role="group" aria-label="연도 선택">
            <button
              type="button"
              aria-label="이전 연도"
              onClick={() => setYear((y) => Math.max(2000, y - 1))}
              className="grid h-9 w-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100"
            >
              <ChevronLeft size={19} />
            </button>
            <select
              aria-label="연도"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="cursor-pointer bg-transparent pr-0.5 text-[16px] font-extrabold text-slate-800 focus:outline-none"
              data-testid="year-select"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}년
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label="다음 연도"
              onClick={() => setYear((y) => Math.min(2100, y + 1))}
              className="grid h-9 w-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>

        {/* 데스크톱 탭 */}
        <nav className="mx-auto hidden max-w-6xl px-4 pb-3 md:block" aria-label="주요 메뉴">
          <div className="inline-flex rounded-2xl bg-slate-100 p-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => changeTab(t.key)}
                  aria-current={active ? 'page' : undefined}
                  data-testid={`tab-${t.key}`}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-[15.5px] font-bold transition-colors ${
                    active ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon size={18} /> {t.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-4 sm:pt-6 md:pb-14">
        {tab === 'dashboard' ? (
          <Dashboard
            transactions={transactions}
            year={year}
            summary={summary}
            onAdd={openAdd}
            onGoTab={changeTab}
            onLoadSample={handleLoadSample}
            onReset={handleReset}
            onBackup={handleBackup}
            onRestoreFile={handleRestoreFile}
            onExport={handleExport}
            onOpenReport={() => setReportOpen(true)}
          />
        ) : null}

        {tab === 'ledger' ? (
          <LedgerTab
            transactions={transactions}
            year={year}
            onAdd={openAdd}
            onEdit={openEdit}
            onDelete={handleDelete}
            onOpenReport={() => setReportOpen(true)}
          />
        ) : null}

        {tab === 'import' ? (
          <ImportTab transactions={transactions} year={year} onAddImported={handleAddImported} showToast={showToast} />
        ) : null}

        {tab === 'tax' ? <TaxGuideTab summary={summary} year={year} /> : null}
      </main>

      {/* 모바일 하단 탭 */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="주요 메뉴"
      >
        <div className="grid grid-cols-4">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => changeTab(t.key)}
                aria-current={active ? 'page' : undefined}
                data-testid={`mnav-${t.key}`}
                className={`flex min-h-[62px] flex-col items-center justify-center gap-1 px-1 py-2 text-[12.5px] font-bold ${
                  active ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <span className={`grid h-8 w-12 place-items-center rounded-full ${active ? 'bg-emerald-100' : ''}`}>
                  <Icon size={21} />
                </span>
                {t.short}
              </button>
            );
          })}
        </div>
      </nav>

      <TransactionForm open={formOpen} initial={editing} extraAccounts={extraAccounts} onClose={closeForm} onSave={handleSave} />

      <EvidenceReport open={reportOpen} onClose={() => setReportOpen(false)} transactions={transactions} year={year} />

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title || ''}
        message={confirm?.message || ''}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const fn = confirm?.onConfirm;
          setConfirm(null);
          fn?.();
        }}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
