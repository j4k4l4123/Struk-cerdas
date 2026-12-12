import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Plus,
  ReceiptText,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { SplitBillConfig, Transaction } from '../types/finance';
import {
  calculateSplitBill,
  formatIDR,
  formatWhatsAppSplitMessage,
} from '../utils/finance';

interface SplitBillViewProps {
  config: SplitBillConfig;
  onChange: (next: SplitBillConfig) => void;
  onLogPersonalShare: (tx: Omit<Transaction, 'id'>) => void;
}

export const SplitBillView: React.FC<SplitBillViewProps> = ({
  config,
  onChange,
  onLogPersonalShare,
}) => {
  const [newParticipantName, setNewParticipantName] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [itemError, setItemError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loggedParticipantId, setLoggedParticipantId] = useState<string | null>(null);

  const summary = useMemo(() => calculateSplitBill(config), [config]);
  const waText = useMemo(() => formatWhatsAppSplitMessage(config, summary), [config, summary]);

  const handleAddParticipant = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newParticipantName.trim();
    if (!name) return;
    onChange({
      ...config,
      participants: [...config.participants, { id: `p-${Date.now()}`, name }],
    });
    setNewParticipantName('');
  };

  const handleRemoveParticipant = (participantId: string) => {
    if (config.participants.length <= 1) return;
    onChange({
      ...config,
      participants: config.participants.filter((p) => p.id !== participantId),
      items: config.items.map((item) => ({
        ...item,
        assignedTo: item.assignedTo.filter((id) => id !== participantId),
      })),
    });
  };

  const toggleItemAssignee = (itemId: string, participantId: string) => {
    onChange({
      ...config,
      items: config.items.map((item) => {
        if (item.id !== itemId) return item;
        const exists = item.assignedTo.includes(participantId);
        return {
          ...item,
          assignedTo: exists
            ? item.assignedTo.filter((id) => id !== participantId)
            : [...item.assignedTo, participantId],
        };
      }),
    });
  };

  const assignItemToAll = (itemId: string) => {
    const allIds = config.participants.map((p) => p.id);
    onChange({
      ...config,
      items: config.items.map((item) =>
        item.id === itemId ? { ...item, assignedTo: allIds } : item
      ),
    });
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newItemName.trim();
    const price = Math.round(Number(newItemPrice) || 0);
    if (!name || price <= 0) {
      setItemError('Isi nama menu dan harga yang valid (lebih dari Rp0).');
      return;
    }
    setItemError(null);
    const defaultAssignee = config.participants[0] ? [config.participants[0].id] : [];
    onChange({
      ...config,
      items: [
        ...config.items,
        {
          id: `item-${Date.now()}`,
          name,
          quantity: 1,
          totalPrice: price,
          assignedTo: defaultAssignee,
        },
      ],
    });
    setNewItemName('');
    setNewItemPrice('');
  };

  const handleRemoveItem = (itemId: string) => {
    onChange({
      ...config,
      items: config.items.filter((i) => i.id !== itemId),
    });
  };

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(waText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = waText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleLogShare = (participantId: string, participantName: string, amount: number) => {
    if (amount <= 0) return;
    onLogPersonalShare({
      merchant: `${config.merchant || 'Patungan Bersama'} (Bagian ${participantName})`,
      date: config.date,
      category: 'Makanan & Minuman',
      paymentMethod: 'QRIS',
      total: amount,
      notes: `Patungan adil dari total ${formatIDR(summary.grandTotal)}`,
      source: 'manual',
    });
    setLoggedParticipantId(participantId);
    setTimeout(() => setLoggedParticipantId(null), 2500);
  };

  return (
    <div className="space-y-6">
      <section className="space-y-1.5 max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 balance-text">
          Kalkulator Patungan Adil
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Pilih siapa memesan menu apa. Pajak PB1, biaya servis, dan diskon otomatis dibagi secara
          proporsional sesuai porsi masing-masing orang.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Bill Details, Participants & Item Assignment */}
        <section className="lg:col-span-7 space-y-6">
          {/* Bill Info & Participants */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="split-merchant"
                  className="block text-xs font-medium text-slate-600"
                >
                  Nama Tempat / Acara
                </label>
                <input
                  id="split-merchant"
                  type="text"
                  value={config.merchant}
                  onChange={(e) => onChange({ ...config, merchant: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="split-date" className="block text-xs font-medium text-slate-600">
                  Tanggal
                </label>
                <input
                  id="split-date"
                  type="date"
                  value={config.date}
                  onChange={(e) => onChange({ ...config, date: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Peserta Patungan ({config.participants.length} orang)
              </h2>

              <div className="flex flex-wrap gap-2">
                {config.participants.map((p) => (
                  <div
                    key={p.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-800 bg-slate-100 rounded-lg"
                  >
                    <span>{p.name}</span>
                    {config.participants.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Hapus peserta ${p.name}`}
                        onClick={() => handleRemoveParticipant(p.id)}
                        className="p-0.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddParticipant} className="flex gap-2">
                <label htmlFor="new-participant-input" className="sr-only">
                  Nama peserta baru
                </label>
                <input
                  id="new-participant-input"
                  type="text"
                  value={newParticipantName}
                  onChange={(e) => setNewParticipantName(e.target.value)}
                  placeholder="Tambah nama teman (misal: Raka)"
                  className="flex-1 px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>Tambah</span>
                </button>
              </form>
            </div>
          </div>

          {/* Items & Assignment Matrix */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Pembagian Menu ({config.items.length} item)
              </h2>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Subtotal {formatIDR(summary.subtotal)}
              </span>
            </div>

            {config.items.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                Belum ada item. Tambahkan menu di bawah atau kirim langsung dari Pemindai Struk.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {config.items.map((item) => {
                  const unassigned = item.assignedTo.length === 0;
                  return (
                    <div key={item.id} className="py-4 first:pt-0 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            {unassigned
                              ? 'Belum dipilih pemesannya'
                              : `Ditanggung ${item.assignedTo.length} orang`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                            {formatIDR(item.totalPrice)}
                          </span>
                          <button
                            type="button"
                            aria-label={`Hapus menu ${item.name}`}
                            onClick={() => handleRemoveItem(item.id)}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {config.participants.map((p) => {
                          const active = item.assignedTo.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleItemAssignee(item.id, p.id)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                                active
                                  ? 'bg-teal-700 text-white border-teal-700'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                              }`}
                            >
                              {p.name}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => assignItemToAll(item.id)}
                          className="px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 underline underline-offset-2 whitespace-nowrap cursor-pointer"
                        >
                          Bagi rata
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add New Item Inline Form */}
            <form onSubmit={handleAddItem} className="pt-4 border-t border-slate-200 space-y-2.5">
              <p className="text-xs font-medium text-slate-600">Tambah menu manual</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  aria-label="Nama menu baru"
                  value={newItemName}
                  onChange={(e) => {
                    setNewItemName(e.target.value);
                    if (itemError) setItemError(null);
                  }}
                  placeholder="Nama makanan / minuman"
                  className="flex-1 px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                />
                <input
                  type="number"
                  min={0}
                  aria-label="Harga menu baru dalam Rupiah"
                  value={newItemPrice}
                  onChange={(e) => {
                    setNewItemPrice(e.target.value);
                    if (itemError) setItemError(null);
                  }}
                  placeholder="Harga (Rp)"
                  className="sm:w-36 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Tambah Menu</span>
                </button>
              </div>
              {itemError && <p className="text-xs text-red-600">{itemError}</p>}
            </form>

            {/* Shared Tax, Service & Discount */}
            <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="split-tax" className="block text-xs font-medium text-slate-600">
                  Pajak PB1 / PPN (Rp)
                </label>
                <input
                  id="split-tax"
                  type="number"
                  min={0}
                  value={config.tax}
                  onChange={(e) =>
                    onChange({ ...config, tax: Math.max(0, Math.round(Number(e.target.value) || 0)) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="split-service" className="block text-xs font-medium text-slate-600">
                  Biaya Servis (Rp)
                </label>
                <input
                  id="split-service"
                  type="number"
                  min={0}
                  value={config.serviceCharge}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      serviceCharge: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="split-discount"
                  className="block text-xs font-medium text-slate-600"
                >
                  Diskon (Rp)
                </label>
                <input
                  id="split-discount"
                  type="number"
                  min={0}
                  value={config.discount}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      discount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Right: Per-Person Summary & WhatsApp Export */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Ringkasan per Orang</h2>
              <p className="text-xs text-slate-500">Pajak & servis otomatis proporsional</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Total Tagihan</p>
              <p
                data-testid="split-grand-total"
                className="text-xl font-bold font-mono tabular-nums text-slate-900"
              >
                {formatIDR(summary.grandTotal)}
              </p>
            </div>
          </div>

          {summary.unassignedAmount > 0 && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
              <span>
                Masih ada item senilai{' '}
                <strong className="font-mono tabular-nums">
                  {formatIDR(summary.unassignedAmount)}
                </strong>{' '}
                yang belum ditetapkan pesertanya.
              </span>
            </div>
          )}

          <div className="divide-y divide-slate-200">
            {summary.perPerson.map((person) => (
              <div key={person.participantId} className="py-4 first:pt-0 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{person.name}</h3>
                  <span className="text-lg font-bold font-mono tabular-nums text-teal-800">
                    {formatIDR(person.finalTotal)}
                  </span>
                </div>

                {person.itemDetails.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada menu dipilih</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-600">
                    {person.itemDetails.map((detail, idx) => (
                      <li key={`${detail.itemName}-${idx}`} className="flex justify-between gap-2">
                        <span className="truncate">
                          {detail.itemName}
                          {detail.sharedWithCount > 1 ? ` (÷${detail.sharedWithCount})` : ''}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatIDR(detail.shareAmount)}
                        </span>
                      </li>
                    ))}
                    {(person.taxShare > 0 || person.serviceShare > 0) && (
                      <li className="flex justify-between gap-2 text-slate-500">
                        <span>Pajak & servis proporsional</span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatIDR(person.taxShare + person.serviceShare)}
                        </span>
                      </li>
                    )}
                    {person.discountShare > 0 && (
                      <li className="flex justify-between gap-2 text-emerald-700">
                        <span>Potongan diskon</span>
                        <span className="font-mono tabular-nums shrink-0">
                          -{formatIDR(person.discountShare)}
                        </span>
                      </li>
                    )}
                  </ul>
                )}

                {person.finalTotal > 0 && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleLogShare(person.participantId, person.name, person.finalTotal)
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                    >
                      <ReceiptText className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {loggedParticipantId === person.participantId
                          ? 'Tercatat ke Buku Kas'
                          : `Catat bagian ${person.name} ke Buku Kas`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Ringkasan Tersalin untuk WhatsApp</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>Salin Ringkasan WhatsApp</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
