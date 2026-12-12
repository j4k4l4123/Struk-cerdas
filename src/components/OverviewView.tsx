import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Loader2,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import type { QuickExpenseCandidate, Transaction, WorkspaceTab } from '../types/finance';
import { QUICK_EXPENSE_EXAMPLES } from '../data/seedData';
import { parseExpenseTextApi } from '../services/api';
import {
  formatIDR,
  formatShortDate,
  getBudgetSummary,
  getCategoryBreakdown,
  getDailySpendingSeries,
} from '../utils/finance';

interface OverviewViewProps {
  transactions: Transaction[];
  monthlyBudget: number;
  onAddTransactions: (items: Omit<Transaction, 'id'>[]) => void;
  onDeleteTransaction: (id: string) => void;
  onNavigate: (tab: WorkspaceTab) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  transactions,
  monthlyBudget,
  onAddTransactions,
  onDeleteTransaction,
  onNavigate,
}) => {
  const [quickText, setQuickText] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<QuickExpenseCandidate[]>([]);

  const summary = useMemo(
    () => getBudgetSummary(transactions, monthlyBudget),
    [transactions, monthlyBudget]
  );
  const breakdown = useMemo(() => getCategoryBreakdown(transactions), [transactions]);
  const latestDate = useMemo(() => {
    if (transactions.length === 0) return new Date().toISOString().slice(0, 10);
    return transactions.reduce(
      (max, tx) => (tx.date > max ? tx.date : max),
      transactions[0].date
    );
  }, [transactions]);
  const dailySeries = useMemo(
    () => getDailySpendingSeries(transactions, latestDate, 7),
    [transactions, latestDate]
  );
  const maxDaily = useMemo(
    () => Math.max(1, ...dailySeries.map((d) => d.total)),
    [dailySeries]
  );

  const recentTransactions = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6),
    [transactions]
  );

  const handleQuickParse = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (trimmed.length < 3) {
      setParseError('Tuliskan minimal satu pengeluaran, misalnya "Kopi susu 22rb pakai QRIS".');
      return;
    }

    setIsParsing(true);
    setParseError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const result = await parseExpenseTextApi(trimmed, today);
      if (result.expenses.length === 0) {
        setParseError(
          'Tidak ditemukan nominal Rupiah pada kalimat tersebut. Sertakan perkiraan harga, misalnya 25rb.'
        );
      } else {
        setCandidates(result.expenses);
      }
    } catch (error) {
      setParseError(
        error instanceof Error ? error.message : 'Gagal memproses catatan pengeluaran.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleConfirmCandidates = () => {
    if (candidates.length === 0) return;
    onAddTransactions(
      candidates.map((c) => ({
        merchant: c.merchant,
        category: c.category,
        paymentMethod: c.paymentMethod,
        total: c.total,
        date: c.date,
        notes: c.notes,
        source: 'quick-ai',
      }))
    );
    setCandidates([]);
    setQuickText('');
  };

  const statusTone =
    summary.status === 'over'
      ? 'text-red-700'
      : summary.status === 'warning'
        ? 'text-amber-700'
        : 'text-emerald-700';

  const progressColor =
    summary.status === 'over'
      ? 'bg-red-600'
      : summary.status === 'warning'
        ? 'bg-amber-500'
        : 'bg-teal-700';

  return (
    <div className="space-y-8">
      {/* Intro & Quick Actions Header */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 balance-text">
            Ringkasan Keuangan Harian
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Pantau arus pengeluaran bulanan, catat belanja lewat bahasa sehari-hari, atau pindai
            foto struk secara otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('split')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Users className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Hitung Patungan</span>
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section
        aria-label="Ringkasan metrik anggaran"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
          <p
            data-testid="kpi-total-spent"
            className="text-2xl font-semibold font-mono tabular-nums text-slate-900"
          >
            {formatIDR(summary.totalSpent)}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Dari batas {formatIDR(monthlyBudget)}
          </p>
        </div>

        <div className="p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500">Sisa Anggaran</p>
            <span className={`text-xs font-medium ${statusTone}`}>{summary.statusLabel}</span>
          </div>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatIDR(summary.remaining)}
          </p>
          <div className="space-y-1">
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${progressColor}`}
                style={{ width: `${Math.min(100, summary.utilizationPercent)}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Terpakai {summary.utilizationPercent}% bulan ini
            </p>
          </div>
        </div>

        <div className="p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500">Aktivitas Transaksi</p>
          <p
            data-testid="kpi-tx-count"
            className="text-2xl font-semibold font-mono tabular-nums text-slate-900"
          >
            {summary.transactionCount}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            Rata-rata {formatIDR(summary.averagePerTransaction)} / transaksi
          </p>
        </div>

        <div className="p-5 space-y-2">
          <p className="text-xs font-medium text-slate-500">Kategori Terbesar</p>
          <p className="text-lg font-semibold text-slate-900 truncate">
            {summary.topCategory ? summary.topCategory.category : 'Belum ada data'}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {summary.topCategory ? formatIDR(summary.topCategory.total) : 'Rp0'}
          </p>
        </div>
      </section>

      {/* Quick Natural-Language AI Expense Entry */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Catat Cepat Bahasa Sehari-hari
            </h2>
            <p className="text-sm text-slate-600">
              Ketik pengeluaran secara santai dalam satu kalimat; AI otomatis memecah item, nominal,
              kategori, dan metode bayar.
            </p>
          </div>
        </div>

        <form onSubmit={handleQuickParse} className="space-y-3">
          <label htmlFor="quick-expense-input" className="sr-only">
            Tuliskan pengeluaran harian Anda
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="quick-expense-input"
              type="text"
              value={quickText}
              onChange={(e) => {
                setQuickText(e.target.value);
                if (parseError) setParseError(null);
              }}
              placeholder='Contoh: "Tadi beli es kopi susu 22rb, parkir 3rb, makan soto 28rb pakai QRIS"'
              className="flex-1 px-4 py-2.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
            />
            <button
              type="submit"
              disabled={isParsing}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isParsing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Memproses AI...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Urai dengan AI</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
            <span>Coba contoh:</span>
            {QUICK_EXPENSE_EXAMPLES.map((example, idx) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  setQuickText(example);
                  setParseError(null);
                }}
                className="text-left text-teal-700 hover:text-teal-900 underline underline-offset-2 cursor-pointer"
              >
                Contoh {idx + 1}
              </button>
            ))}
          </div>
        </form>

        {parseError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{parseError}</span>
          </div>
        )}

        {candidates.length > 0 && (
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <p className="text-sm font-medium text-slate-900">
                Terdeteksi {candidates.length} transaksi siap simpan
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCandidates([])}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCandidates}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Simpan Semua ke Buku Kas</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {candidates.map((item, idx) => (
                <div
                  key={`${item.merchant}-${idx}`}
                  className="flex items-center justify-between gap-4 px-4 py-3 bg-slate-50/70"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{item.merchant}</p>
                    <p className="text-xs text-slate-500">
                      {item.category} · {item.paymentMethod} · {formatShortDate(item.date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                      {formatIDR(item.total)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Hapus kandidat ${item.merchant}`}
                      onClick={() =>
                        setCandidates((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Main 2-Column Data Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Category Distribution + 7-Day Trend */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-slate-900">Distribusi Kategori</h2>
              <span className="text-xs text-slate-500">{breakdown.length} kategori aktif</span>
            </div>

            {breakdown.length === 0 ? (
              <p className="text-sm text-slate-500 py-6">
                Belum ada pengeluaran tercatat. Mulai dengan memindai struk atau mencatat cepat.
              </p>
            ) : (
              <div className="space-y-3.5">
                {breakdown.map((item) => (
                  <div key={item.category} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-800 truncate">{item.category}</span>
                      <span className="font-mono tabular-nums text-slate-900 shrink-0">
                        {formatIDR(item.total)}{' '}
                        <span className="text-xs text-slate-500">({item.percentage}%)</span>
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, item.percentage)}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-6 border-t border-slate-200 space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Pola 7 Hari Terakhir</h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Puncak {formatIDR(maxDaily)}
              </span>
            </div>
            <div
              className="grid grid-cols-7 gap-2 items-end h-28 pt-3"
              role="img"
              aria-label="Grafik batang pengeluaran 7 hari terakhir"
            >
              {dailySeries.map((point) => {
                const heightPct = point.total > 0 ? Math.max(12, (point.total / maxDaily) * 100) : 4;
                return (
                  <div key={point.date} className="flex flex-col items-center gap-1.5 h-full">
                    <div className="w-full flex-1 flex items-end">
                      <div
                        title={`${formatShortDate(point.date)}: ${formatIDR(point.total)}`}
                        className={`w-full rounded-t transition-colors ${
                          point.total > 0 ? 'bg-teal-700/85 hover:bg-teal-700' : 'bg-slate-200'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {point.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Recent Transactions */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-slate-900">Transaksi Terbaru</h2>
              <button
                type="button"
                onClick={() => onNavigate('ledger')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Lihat Semua & Pelatih AI</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="py-12 text-center space-y-3">
                <p className="text-sm text-slate-600">Belum ada transaksi di buku kas Anda.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('scanner')}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
                >
                  Pindai Struk Pertama
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {recentTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-slate-900 truncate">{tx.merchant}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {tx.category} · {tx.paymentMethod} · {formatShortDate(tx.date)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                        {formatIDR(tx.total)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Hapus transaksi ${tx.merchant}`}
                        onClick={() => onDeleteTransaction(tx.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Menampilkan {recentTransactions.length} transaksi paling baru</span>
            <button
              type="button"
              onClick={() => onNavigate('ledger')}
              className="text-slate-700 font-medium hover:text-teal-700 cursor-pointer"
            >
              Kelola anggaran & ekspor CSV
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
