import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSplitBill,
  filterTransactions,
  formatIDR,
  formatWhatsAppSplitMessage,
  getBudgetSummary,
  getCategoryBreakdown,
  getDailySpendingSeries,
  transactionsToCsv,
} from './finance';
import type { SplitBillConfig, Transaction } from '../types/finance';

const sampleTransactions: Transaction[] = [
  {
    id: 't1',
    merchant: 'Warung Rawon Setan',
    date: '2026-12-11',
    category: 'Makanan & Minuman',
    paymentMethod: 'QRIS',
    total: 65000,
    notes: 'Makan siang',
    source: 'receipt',
  },
  {
    id: 't2',
    merchant: 'Pasar Segar Mart',
    date: '2026-12-10',
    category: 'Belanja Harian',
    paymentMethod: 'Tunai',
    total: 190000,
    notes: 'Beras, telur, minyak goreng',
    source: 'receipt',
  },
  {
    id: 't3',
    merchant: 'Trans Jatim & Parkir',
    date: '2026-12-10',
    category: 'Transportasi',
    paymentMethod: 'E-Wallet',
    total: 25000,
    notes: 'Pulang pergi kerja',
    source: 'quick-ai',
  },
];

test('formatIDR formats Indonesian Rupiah cleanly', () => {
  assert.equal(formatIDR(174800), 'Rp174.800');
  assert.equal(formatIDR(0), 'Rp0');
  assert.equal(formatIDR(-5000), '-Rp5.000');
});

test('getBudgetSummary computes spending, utilization, and status thresholds', () => {
  const safe = getBudgetSummary(sampleTransactions, 1000000);
  assert.equal(safe.totalSpent, 280000);
  assert.equal(safe.remaining, 720000);
  assert.equal(safe.utilizationPercent, 28);
  assert.equal(safe.status, 'normal');
  assert.equal(safe.topCategory?.category, 'Belanja Harian');

  const warning = getBudgetSummary(sampleTransactions, 320000);
  assert.equal(warning.status, 'warning');

  const over = getBudgetSummary(sampleTransactions, 200000);
  assert.equal(over.status, 'over');
  assert.equal(over.remaining, -80000);
});

test('getCategoryBreakdown sorts descending by spend and calculates shares', () => {
  const breakdown = getCategoryBreakdown(sampleTransactions);
  assert.equal(breakdown.length, 3);
  assert.equal(breakdown[0].category, 'Belanja Harian');
  assert.equal(breakdown[0].total, 190000);
  assert.equal(breakdown[0].percentage, 68);
});

test('getDailySpendingSeries returns exact N days aligned to reference date', () => {
  const series = getDailySpendingSeries(sampleTransactions, '2026-12-11', 5);
  assert.equal(series.length, 5);
  assert.equal(series[4].date, '2026-12-11');
  assert.equal(series[4].total, 65000);
  assert.equal(series[3].date, '2026-12-10');
  assert.equal(series[3].total, 215000);
});

test('filterTransactions supports search, category, and payment method filters', () => {
  assert.equal(filterTransactions(sampleTransactions, { search: 'rawon' }).length, 1);
  assert.equal(
    filterTransactions(sampleTransactions, { category: 'Belanja Harian' }).length,
    1
  );
  assert.equal(filterTransactions(sampleTransactions, { paymentMethod: 'QRIS' }).length, 1);
  assert.equal(
    filterTransactions(sampleTransactions, { search: 'beras', paymentMethod: 'QRIS' }).length,
    0
  );
});

test('calculateSplitBill allocates items, tax, service charge, and discount proportionally with exact total reconciliation', () => {
  const config: SplitBillConfig = {
    merchant: 'Kopi Senja Surabaya',
    date: '2026-12-11',
    tax: 15200,
    serviceCharge: 7600,
    discount: 0,
    participants: [
      { id: 'p1', name: 'Raka' },
      { id: 'p2', name: 'Siti' },
    ],
    items: [
      { id: 'i1', name: 'Rawon Iga Bakar', quantity: 1, totalPrice: 58000, assignedTo: ['p1'] },
      { id: 'i2', name: 'Nasi Goreng Jawa', quantity: 1, totalPrice: 38000, assignedTo: ['p2'] },
      {
        id: 'i3',
        name: '2x Es Kopi Susu Aren',
        quantity: 2,
        totalPrice: 44000,
        assignedTo: ['p1', 'p2'],
      },
      {
        id: 'i4',
        name: '2x Es Teh Tawar',
        quantity: 2,
        totalPrice: 12000,
        assignedTo: ['p1', 'p2'],
      },
    ],
  };

  const result = calculateSplitBill(config);
  assert.equal(result.subtotal, 152000);
  assert.equal(result.unassignedAmount, 0);
  assert.equal(result.grandTotal, 174800);

  const sumOfShares = result.perPerson.reduce((sum, p) => sum + p.finalTotal, 0);
  assert.equal(sumOfShares, 174800);

  const raka = result.perPerson.find((p) => p.participantId === 'p1')!;
  const siti = result.perPerson.find((p) => p.participantId === 'p2')!;
  assert.equal(raka.itemsSubtotal, 86000);
  assert.equal(siti.itemsSubtotal, 66000);
  assert.ok(raka.finalTotal > siti.finalTotal);

  const waMessage = formatWhatsAppSplitMessage(config, result);
  assert.match(waMessage, /Kopi Senja Surabaya/);
  assert.match(waMessage, /Raka/);
  assert.match(waMessage, /Rp174\.800/);
});

test('transactionsToCsv exports valid RFC-4180 escaped CSV rows', () => {
  const csv = transactionsToCsv(sampleTransactions);
  const lines = csv.split('\n');
  assert.equal(lines.length, 4);
  assert.match(lines[0], /^Tanggal,Merchant,Kategori/);
  assert.match(lines[2], /"Beras, telur, minyak goreng"/);
});
