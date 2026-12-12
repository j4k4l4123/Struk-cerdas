import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  Lightbulb,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BudgetInsightResponse,
  ExpenseCategory,
  PaymentMethod,
  Transaction,
} from '../types/finance';
import { fetchBudgetInsightsApi } from '../services/api';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  filterTransactions,
  formatIDR,
  formatShortDate,
  getBudgetSummary,
  getCategoryBreakdown,
  transactionsToCsv,
} from '../utils/finance';

interface LedgerBudgetViewProps {
  transactions: Transaction[];
  monthlyBudget: number;
  onUpdateBudget: (nextBudget: number) => void;
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => void;
  onDeleteTransaction: (id: string) => void;
}

export const LedgerBudgetView: React.FC<LedgerBudgetViewProps> = ({
  transactions,
  monthlyBudget,
  onUpdateBudget,
  onAddTransaction,
  onDeleteTransaction,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'Semua'>('Semua');
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | 'Semua'>('Semua');
  const [showManualForm, setShowManualForm] = useState(false);

  // Manual form state
  const [merchant, setMerchant] = useState('');
  const [totalInput, setTotalInput] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<ExpenseCategory>('Makanan & Minuman');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('QRIS');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Budget editing state
  const [budgetDraft, setBudgetDraft] = useState(String(monthlyBudget));

  // AI Coach state
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insights, setInsights] = useState<BudgetInsightResponse | null>(null);

  const filtered = useMemo(
    () =>
      filterTransactions(transactions, {
        search,
        category: categoryFilter,
        paymentMethod: paymentFilter,
      }),
    [transactions, search, categoryFilter, paymentFilter]
  );

  const summary = useMemo(
    () => getBudgetSummary(transactions, monthlyBudget),
    [transactions, monthlyBudget]
  );
  const breakdown = useMemo(() => getCategoryBreakdown(transactions), [transactions]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMerchant = merchant.trim();
    const amount = Math.round(Number(totalInput) || 0);
    if (!cleanMerchant) {
      setFormError('Nama tempat atau deskripsi pengeluaran wajib diisi.');
      return;
    }
    if (amount <= 0) {
      setFormError('Nominal pengeluaran harus lebih dari Rp0.');
      return;
    }
    setFormError(null);
    onAddTransaction({
      merchant: cleanMerchant,
      date,
      category,
      paymentMethod,
      total: amount,
      notes: notes.trim() || 'Catat manual',
      source: 'manual',
    });
    setMerchant('');
    setTotalInput('');
    setNotes('');
    setShowManualForm(false);
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(Number(budgetDraft) || 0);
    if (val >= 100000) {
      onUpdateBudget(val);
    }
  };

  const handleExportCsv = () => {
    const csv = transactionsToCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `strukcerdas-riwayat-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAskCoach = async () => {
    setIsLoadingInsights(true);
    setInsightsError(null);
    try {
      const result = await fetchBudgetInsightsApi({
        monthlyBudget,
        totalSpent: summary.totalSpent,
        categoryBreakdown: breakdown.map((b) => ({
          category: b.category,
          total: b.total,
          count: b.count,
          percentage: b.percentage,
        })),
        recentTransactions: transactions.slice(0, 15).map((t) => ({
          merchant: t.merchant,
          category: t.category,
          total: t.total,
          date: t.date,
        })),
      });
      setInsights(result);
    } catch (error) {
      setInsightsError(
        error instanceof Error ? error.message : 'Gagal memuat analisis anggaran dari AI.'
      );
    } finally {
      setIsLoadingInsights(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 balance-text">
            Riwayat &amp; Pelatih Anggaran
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Kelola seluruh catatan transaksi, atur target anggaran bulanan, dan dapatkan rekomendasi
            hemat berbasis data nyata dari Gemini AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setShowManualForm((prev) => !prev)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showManualForm ? (
              <>
                <X className="w-4 h-4" aria-hidden="true" />
                <span>Tutup Form</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Tambah Manual</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Budget Target & AI Budget Coach */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">Target Anggaran Bulanan</h2>
            <p className="text-xs text-slate-500">
              Ubah batas pengeluaran bulanan untuk memantau kesehatan kas.
            </p>
          </div>

          <form onSubmit={handleSaveBudget} className="space-y-3">
            <label htmlFor="monthly-budget-input" className="block text-xs font-medium text-slate-600">
              Batas Anggaran (Rupiah)
            </label>
            <div className="flex gap-2">
              <input
                id="monthly-budget-input"
                type="number"
                min={100000}
                step={50000}
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="flex-1 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Simpan
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Terpakai saat ini</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {formatIDR(summary.totalSpent)} ({summary.utilizationPercent}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Sisa anggaran</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {formatIDR(summary.remaining)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Status</span>
              <span
                className={`font-semibold ${
                  summary.status === 'over'
                    ? 'text-red-700'
                    : summary.status === 'warning'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {summary.statusLabel}
              </span>
            </div>
          </div>
        </div>

        {/* AI Budget Coach Panel */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-slate-900">Pelatih Anggaran AI</h2>
              <p className="text-xs text-slate-500">
                Analisis pola belanja aktual Anda dengan Gemini AI untuk menyusun langkah hemat 7
                hari ke depan.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAskCoach}
              disabled={isLoadingInsights || transactions.length === 0}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLoadingInsights ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Menganalisis Pola...</span>
                </>
              ) : (
                <>
                  <Lightbulb className="w-4 h-4" aria-hidden="true" />
                  <span>Minta Analisis AI</span>
                </>
              )}
            </button>
          </div>

          {insightsError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
              <span>{insightsError}</span>
            </div>
          )}

          {isLoadingInsights ? (
            <div className="space-y-3 py-2" aria-busy="true">
              <div className="h-5 w-2/3 bg-slate-100 rounded animate-pulse" />
              <div className="h-12 w-full bg-slate-100 rounded animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-24 bg-slate-100 rounded-lg animate-pulse" />
              </div>
            </div>
          ) : !insights ? (
            <p className="text-sm text-slate-500 py-4 border-t border-slate-200">
              Klik &ldquo;Minta Analisis AI&rdquo; untuk mendapatkan ringkasan kebiasaan belanja,
              kategori yang perlu diwaspadai, dan estimasi penghematan bulanan dalam Rupiah.
            </p>
          ) : (
            <div className="pt-4 border-t border-slate-200 space-y-5">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-slate-500">
                  Status: <strong className="text-slate-900">{insights.healthStatus}</strong> ·
                  Perlu dipantau: <strong className="text-slate-900">{insights.watchCategory}</strong>
                </p>
                <h3 className="text-base font-semibold text-slate-900">{insights.headline}</h3>
                <p className="text-sm text-slate-600">{insights.summary}</p>
              </div>

              {insights.keyFindings.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700">Temuan Utama</h4>
                  <ul className="list-disc list-inside space-y-1 text-sm text-slate-700">
                    {insights.keyFindings.map((finding, idx) => (
                      <li key={idx}>{finding}</li>
                    ))}
                  </ul>
                </div>
              )}

              {insights.actionableTips.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-slate-700">Rencana Hemat Mingguan</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {insights.actionableTips.map((tip, idx) => (
                      <div
                        key={idx}
                        className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 flex flex-col justify-between"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">{tip.title}</p>
                          <p className="text-xs text-slate-600 leading-relaxed">{tip.description}</p>
                        </div>
                        <p className="text-xs font-mono tabular-nums font-semibold text-teal-800 pt-2 border-t border-slate-200">
                          Potensi hemat {formatIDR(tip.estimatedMonthlySavings)}/bln
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Collapsible Manual Entry Form */}
      {showManualForm && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Catat Transaksi Manual</h2>
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label htmlFor="manual-merchant" className="block text-xs font-medium text-slate-600">
                  Nama Tempat / Keperluan
                </label>
                <input
                  id="manual-merchant"
                  type="text"
                  value={merchant}
                  onChange={(e) => {
                    setMerchant(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Misal: Warung Penyetan"
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="manual-total" className="block text-xs font-medium text-slate-600">
                  Nominal (Rp)
                </label>
                <input
                  id="manual-total"
                  type="number"
                  min={0}
                  value={totalInput}
                  onChange={(e) => {
                    setTotalInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="25000"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="manual-category" className="block text-xs font-medium text-slate-600">
                  Kategori
                </label>
                <select
                  id="manual-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="manual-payment" className="block text-xs font-medium text-slate-600">
                  Metode Bayar
                </label>
                <select
                  id="manual-payment"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label htmlFor="manual-date" className="block text-xs font-medium text-slate-600">
                  Tanggal
                </label>
                <input
                  id="manual-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label htmlFor="manual-notes" className="block text-xs font-medium text-slate-600">
                  Catatan Singkat (Opsional)
                </label>
                <input
                  id="manual-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Rincian barang atau keperluan"
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-red-600">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManualForm(false)}
                className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
              >
                Simpan Transaksi
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Searchable Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="ledger-search" className="sr-only">
              Cari transaksi
            </label>
            <input
              id="ledger-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama toko, item, atau catatan..."
              className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="filter-category" className="sr-only">
              Filter kategori
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ExpenseCategory | 'Semua')}
              className="max-w-full px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            >
              <option value="Semua">Semua Kategori</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <label htmlFor="filter-payment" className="sr-only">
              Filter metode bayar
            </label>
            <select
              id="filter-payment"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentMethod | 'Semua')}
              className="max-w-full px-3 py-2 text-sm text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
            >
              <option value="Semua">Semua Pembayaran</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <p className="text-sm font-medium text-slate-800">Tidak ada transaksi yang cocok</p>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau tambahkan transaksi baru.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile stacked list */}
            <div className="md:hidden divide-y divide-slate-200">
              {filtered.map((tx) => (
                <div key={tx.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium text-slate-900 truncate">{tx.merchant}</p>
                    <p className="text-xs text-slate-500">
                      {tx.category} · {tx.paymentMethod} · {formatShortDate(tx.date)}
                    </p>
                    {tx.notes && <p className="text-xs text-slate-500 line-clamp-2">{tx.notes}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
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

            {/* Desktop data table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Tanggal</th>
                    <th className="py-3 px-4">Merchant &amp; Catatan</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4">Pembayaran</th>
                    <th className="py-3 px-5 text-right">Total</th>
                    <th className="py-3 px-4 w-12">
                      <span className="sr-only">Hapus</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-medium text-slate-900 truncate">{tx.merchant}</p>
                        {tx.notes && <p className="text-xs text-slate-500 truncate">{tx.notes}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {tx.paymentMethod}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatIDR(tx.total)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          aria-label={`Hapus transaksi ${tx.merchant}`}
                          onClick={() => onDeleteTransaction(tx.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
