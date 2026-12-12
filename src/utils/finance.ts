import type {
  ExpenseCategory,
  PaymentMethod,
  SplitBillConfig,
  SplitBillSummary,
  SplitPersonBreakdown,
  Transaction,
} from '../types/finance';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Makanan & Minuman',
  'Belanja Harian',
  'Transportasi',
  'Tagihan & Utilitas',
  'Kesehatan',
  'Hiburan & Gaya Hidup',
  'Lainnya',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'QRIS',
  'Tunai',
  'Transfer Bank',
  'E-Wallet',
  'Kartu Debit/Kredit',
];

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  'Makanan & Minuman': '#0F766E',
  'Belanja Harian': '#0369A1',
  Transportasi: '#B45309',
  'Tagihan & Utilitas': '#4338CA',
  Kesehatan: '#BE123C',
  'Hiburan & Gaya Hidup': '#7C3AED',
  Lainnya: '#475569',
};

export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const isNegative = safe < 0;
  const formatted = Math.abs(safe).toLocaleString('id-ID');
  return `${isNegative ? '-' : ''}Rp${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return isoDate;
  }
  const [year, month, day] = isoDate.split('-').map(Number);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return `${day} ${months[month - 1] ?? ''} ${year}`;
}

export interface BudgetSummary {
  totalSpent: number;
  remaining: number;
  utilizationPercent: number;
  status: 'normal' | 'warning' | 'over';
  statusLabel: string;
  transactionCount: number;
  averagePerTransaction: number;
  topCategory: { category: ExpenseCategory; total: number } | null;
}

export function getBudgetSummary(
  transactions: Transaction[],
  monthlyBudget: number
): BudgetSummary {
  const totalSpent = transactions.reduce((sum, tx) => sum + Math.max(0, tx.total), 0);
  const safeBudget = Math.max(1, monthlyBudget);
  const remaining = monthlyBudget - totalSpent;
  const utilizationPercent = Math.round((totalSpent / safeBudget) * 100);

  let status: BudgetSummary['status'] = 'normal';
  let statusLabel = 'Dalam Batas Aman';
  if (utilizationPercent >= 100) {
    status = 'over';
    statusLabel = 'Melebihi Anggaran';
  } else if (utilizationPercent >= 80) {
    status = 'warning';
    statusLabel = 'Mendekati Batas';
  }

  const breakdown = getCategoryBreakdown(transactions);
  const topCategory =
    breakdown.length > 0 && breakdown[0].total > 0
      ? { category: breakdown[0].category, total: breakdown[0].total }
      : null;

  return {
    totalSpent,
    remaining,
    utilizationPercent,
    status,
    statusLabel,
    transactionCount: transactions.length,
    averagePerTransaction:
      transactions.length > 0 ? Math.round(totalSpent / transactions.length) : 0,
    topCategory,
  };
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  total: number;
  count: number;
  percentage: number;
  color: string;
}

export function getCategoryBreakdown(transactions: Transaction[]): CategoryBreakdownItem[] {
  const map = new Map<ExpenseCategory, { total: number; count: number }>();
  let grandTotal = 0;

  for (const tx of transactions) {
    const amount = Math.max(0, tx.total);
    grandTotal += amount;
    const prev = map.get(tx.category) ?? { total: 0, count: 0 };
    map.set(tx.category, { total: prev.total + amount, count: prev.count + 1 });
  }

  return Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      total: data.total,
      count: data.count,
      percentage: grandTotal > 0 ? Math.round((data.total / grandTotal) * 100) : 0,
      color: CATEGORY_COLORS[category] ?? '#475569',
    }))
    .sort((a, b) => b.total - a.total);
}

export interface DailySpendingPoint {
  date: string;
  label: string;
  total: number;
}

export function getDailySpendingSeries(
  transactions: Transaction[],
  referenceDate = '2026-12-11',
  days = 7
): DailySpendingPoint[] {
  const totalsByDate = new Map<string, number>();
  for (const tx of transactions) {
    totalsByDate.set(tx.date, (totalsByDate.get(tx.date) ?? 0) + Math.max(0, tx.total));
  }

  const [y, m, d] = referenceDate.split('-').map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  const points: DailySpendingPoint[] = [];

  for (let offset = days - 1; offset >= 0; offset--) {
    const dt = new Date(base);
    dt.setUTCDate(base.getUTCDate() - offset);
    const iso = dt.toISOString().slice(0, 10);
    const shortLabel = `${dt.getUTCDate()}/${dt.getUTCMonth() + 1}`;
    points.push({
      date: iso,
      label: shortLabel,
      total: totalsByDate.get(iso) ?? 0,
    });
  }

  return points;
}

export function filterTransactions(
  transactions: Transaction[],
  filters: {
    search?: string;
    category?: ExpenseCategory | 'Semua';
    paymentMethod?: PaymentMethod | 'Semua';
  }
): Transaction[] {
  const query = (filters.search ?? '').trim().toLowerCase();
  return transactions
    .filter((tx) => {
      if (filters.category && filters.category !== 'Semua' && tx.category !== filters.category) {
        return false;
      }
      if (
        filters.paymentMethod &&
        filters.paymentMethod !== 'Semua' &&
        tx.paymentMethod !== filters.paymentMethod
      ) {
        return false;
      }
      if (query) {
        const haystack = [
          tx.merchant,
          tx.category,
          tx.paymentMethod,
          tx.notes,
          ...(tx.items?.map((item) => item.name) ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function calculateSplitBill(config: SplitBillConfig): SplitBillSummary {
  const validParticipantIds = new Set(config.participants.map((p) => p.id));
  const subtotal = config.items.reduce((sum, item) => sum + Math.max(0, item.totalPrice), 0);
  const tax = Math.max(0, config.tax);
  const serviceCharge = Math.max(0, config.serviceCharge);
  const discount = Math.max(0, config.discount);
  const grandTotal = Math.max(0, subtotal + tax + serviceCharge - discount);

  const personMap = new Map<
    string,
    {
      name: string;
      itemsSubtotal: number;
      itemDetails: SplitPersonBreakdown['itemDetails'];
    }
  >();

  for (const p of config.participants) {
    personMap.set(p.id, {
      name: p.name,
      itemsSubtotal: 0,
      itemDetails: [],
    });
  }

  let assignedSubtotal = 0;
  let unassignedAmount = 0;

  for (const item of config.items) {
    const itemTotal = Math.max(0, item.totalPrice);
    const assignees = item.assignedTo.filter((id) => validParticipantIds.has(id));
    if (assignees.length === 0) {
      unassignedAmount += itemTotal;
      continue;
    }

    assignedSubtotal += itemTotal;
    const exactShare = itemTotal / assignees.length;
    for (const pid of assignees) {
      const entry = personMap.get(pid);
      if (entry) {
        entry.itemsSubtotal += exactShare;
        entry.itemDetails.push({
          itemName: item.name,
          shareAmount: Math.round(exactShare),
          sharedWithCount: assignees.length,
        });
      }
    }
  }

  const perPerson: SplitPersonBreakdown[] = config.participants.map((p) => {
    const entry = personMap.get(p.id)!;
    const ratio = assignedSubtotal > 0 ? entry.itemsSubtotal / assignedSubtotal : 0;
    const taxShare = tax * ratio;
    const serviceShare = serviceCharge * ratio;
    const discountShare = discount * ratio;
    const rawFinal = Math.max(0, entry.itemsSubtotal + taxShare + serviceShare - discountShare);

    return {
      participantId: p.id,
      name: p.name,
      itemsSubtotal: Math.round(entry.itemsSubtotal),
      taxShare: Math.round(taxShare),
      serviceShare: Math.round(serviceShare),
      discountShare: Math.round(discountShare),
      finalTotal: Math.round(rawFinal),
      itemDetails: entry.itemDetails,
    };
  });

  // Reconcile rounding difference on the largest contributor when all items are assigned
  if (unassignedAmount === 0 && assignedSubtotal > 0 && perPerson.length > 0) {
    const roundedSum = perPerson.reduce((sum, p) => sum + p.finalTotal, 0);
    const diff = Math.round(grandTotal) - roundedSum;
    if (diff !== 0) {
      let targetIdx = 0;
      for (let i = 1; i < perPerson.length; i++) {
        if (perPerson[i].itemsSubtotal > perPerson[targetIdx].itemsSubtotal) {
          targetIdx = i;
        }
      }
      perPerson[targetIdx] = {
        ...perPerson[targetIdx],
        finalTotal: Math.max(0, perPerson[targetIdx].finalTotal + diff),
      };
    }
  }

  return {
    subtotal: Math.round(subtotal),
    assignedSubtotal: Math.round(assignedSubtotal),
    unassignedAmount: Math.round(unassignedAmount),
    grandTotal: Math.round(grandTotal),
    perPerson,
  };
}

export function formatWhatsAppSplitMessage(
  config: SplitBillConfig,
  summary: SplitBillSummary
): string {
  const lines: string[] = [
    `*Ringkasan Patungan — ${config.merchant || 'Tagihan Bersama'}*`,
    `Tanggal: ${formatShortDate(config.date)}`,
    `Total Tagihan: ${formatIDR(summary.grandTotal)}`,
    '',
  ];

  for (const person of summary.perPerson) {
    if (person.finalTotal === 0 && person.itemDetails.length === 0) continue;
    lines.push(`• *${person.name}*: ${formatIDR(person.finalTotal)}`);
    for (const item of person.itemDetails) {
      const shareNote = item.sharedWithCount > 1 ? ` (bagi ${item.sharedWithCount})` : '';
      lines.push(`   - ${item.itemName}${shareNote}: ${formatIDR(item.shareAmount)}`);
    }
    if (person.taxShare > 0 || person.serviceShare > 0) {
      lines.push(
        `   - Pajak & servis proporsional: ${formatIDR(person.taxShare + person.serviceShare)}`
      );
    }
    if (person.discountShare > 0) {
      lines.push(`   - Potongan diskon: -${formatIDR(person.discountShare)}`);
    }
  }

  lines.push('', 'Dihitung otomatis dengan StrukCerdas.');
  return lines.join('\n');
}

export function transactionsToCsv(transactions: Transaction[]): string {
  const escapeCell = (value: string | number) => {
    const str = String(value);
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = ['Tanggal', 'Merchant', 'Kategori', 'Metode Pembayaran', 'Total (IDR)', 'Catatan'];
  const rows = transactions.map((tx) =>
    [
      escapeCell(tx.date),
      escapeCell(tx.merchant),
      escapeCell(tx.category),
      escapeCell(tx.paymentMethod),
      escapeCell(tx.total),
      escapeCell(tx.notes),
    ].join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
