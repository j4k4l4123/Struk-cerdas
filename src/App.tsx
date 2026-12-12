import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  LayoutDashboard,
  Menu,
  RotateCcw,
  ScanLine,
  Users,
  X,
} from 'lucide-react';
import type { SplitBillConfig, Transaction, WorkspaceTab } from './types/finance';
import {
  DEFAULT_MONTHLY_BUDGET,
  INITIAL_SPLIT_CONFIG,
  INITIAL_TRANSACTIONS,
} from './data/seedData';
import { formatIDR, getBudgetSummary } from './utils/finance';
import { OverviewView } from './components/OverviewView';
import { ReceiptScannerView } from './components/ReceiptScannerView';
import { SplitBillView } from './components/SplitBillView';
import { LedgerBudgetView } from './components/LedgerBudgetView';

const STORAGE_KEYS = {
  transactions: 'strukcerdas_transactions_v1',
  budget: 'strukcerdas_budget_v1',
  split: 'strukcerdas_split_v1',
} as const;

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Ringkasan', breadcrumb: 'Ringkasan', icon: LayoutDashboard },
  { id: 'scanner', label: 'Pindai Struk', breadcrumb: 'Pindai Struk', icon: ScanLine },
  { id: 'split', label: 'Patungan', breadcrumb: 'Kalkulator Patungan', icon: Users },
  { id: 'ledger', label: 'Riwayat & Anggaran', breadcrumb: 'Riwayat & Anggaran', icon: BookOpen },
];

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadStorage<Transaction[]>(STORAGE_KEYS.transactions, INITIAL_TRANSACTIONS)
  );
  const [monthlyBudget, setMonthlyBudget] = useState<number>(() =>
    loadStorage<number>(STORAGE_KEYS.budget, DEFAULT_MONTHLY_BUDGET)
  );
  const [splitConfig, setSplitConfig] = useState<SplitBillConfig>(() =>
    loadStorage<SplitBillConfig>(STORAGE_KEYS.split, INITIAL_SPLIT_CONFIG)
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
    } catch {
      // Ignore storage quota issues
    }
  }, [transactions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.budget, JSON.stringify(monthlyBudget));
    } catch {
      // Ignore storage quota issues
    }
  }, [monthlyBudget]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.split, JSON.stringify(splitConfig));
    } catch {
      // Ignore storage quota issues
    }
  }, [splitConfig]);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((current) => (current === message ? null : current));
    }, 3200);
  };

  const handleAddTransactions = (items: Omit<Transaction, 'id'>[]) => {
    const created: Transaction[] = items.map((item, idx) => ({
      ...item,
      id: `tx-${Date.now()}-${idx}`,
    }));
    setTransactions((prev) => [...created, ...prev]);
    showToast(
      created.length === 1
        ? `Transaksi "${created[0].merchant}" tersimpan ke buku kas.`
        : `${created.length} transaksi baru tersimpan ke buku kas.`
    );
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    showToast('Transaksi dihapus dari buku kas.');
  };

  const handleSendToSplitBill = (nextConfig: SplitBillConfig) => {
    setSplitConfig(nextConfig);
    setActiveTab('split');
    window.scrollTo({ top: 0, behavior: 'instant' });
    showToast(`Item dari "${nextConfig.merchant}" siap dibagi di Kalkulator Patungan.`);
  };

  const handleResetDemoData = () => {
    setTransactions(INITIAL_TRANSACTIONS);
    setMonthlyBudget(DEFAULT_MONTHLY_BUDGET);
    setSplitConfig(INITIAL_SPLIT_CONFIG);
    showToast('Data contoh dikembalikan ke kondisi awal.');
  };

  const budgetSummary = useMemo(
    () => getBudgetSummary(transactions, monthlyBudget),
    [transactions, monthlyBudget]
  );

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  const handleSelectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleSelectTab('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            StrukCerdas
          </button>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-teal-50 text-teal-900'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Budget Progress Summary */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500">Anggaran Bulan Ini</span>
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {budgetSummary.utilizationPercent}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  budgetSummary.status === 'over'
                    ? 'bg-red-600'
                    : budgetSummary.status === 'warning'
                      ? 'bg-amber-500'
                      : 'bg-teal-700'
                }`}
                style={{ width: `${Math.min(100, budgetSummary.utilizationPercent)}%` }}
              />
            </div>
            <p className="text-xs font-mono tabular-nums text-slate-600">
              {formatIDR(budgetSummary.totalSpent)} / {formatIDR(monthlyBudget)}
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetDemoData}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Data Contoh</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold tracking-tight text-slate-900">StrukCerdas</span>
              <button
                type="button"
                aria-label="Tutup menu navigasi"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Navigasi seluler" className="flex-1 p-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-teal-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  handleResetDemoData();
                  setMobileMenuOpen(false);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Data Contoh</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="h-14 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 lg:text-slate-500 lg:font-normal whitespace-nowrap">
                StrukCerdas
              </span>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">{activeNav.breadcrumb}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelectTab('scanner')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ScanLine className="w-4 h-4" aria-hidden="true" />
            <span>Pindai Struk</span>
          </button>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {activeTab === 'overview' && (
            <OverviewView
              transactions={transactions}
              monthlyBudget={monthlyBudget}
              onAddTransactions={handleAddTransactions}
              onDeleteTransaction={handleDeleteTransaction}
              onNavigate={handleSelectTab}
            />
          )}
          {activeTab === 'scanner' && (
            <ReceiptScannerView
              onSaveTransaction={(tx) => handleAddTransactions([tx])}
              onSendToSplitBill={handleSendToSplitBill}
            />
          )}
          {activeTab === 'split' && (
            <SplitBillView
              config={splitConfig}
              onChange={setSplitConfig}
              onLogPersonalShare={(tx) => handleAddTransactions([tx])}
            />
          )}
          {activeTab === 'ledger' && (
            <LedgerBudgetView
              transactions={transactions}
              monthlyBudget={monthlyBudget}
              onUpdateBudget={(next) => {
                setMonthlyBudget(next);
                showToast(`Batas anggaran diperbarui menjadi ${formatIDR(next)}.`);
              }}
              onAddTransaction={(tx) => handleAddTransactions([tx])}
              onDeleteTransaction={handleDeleteTransaction}
            />
          )}
        </main>
      </div>

      {/* Live Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg shadow-lg max-w-sm"
        >
          <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
