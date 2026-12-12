export type ExpenseCategory =
  | 'Makanan & Minuman'
  | 'Belanja Harian'
  | 'Transportasi'
  | 'Tagihan & Utilitas'
  | 'Kesehatan'
  | 'Hiburan & Gaya Hidup'
  | 'Lainnya';

export type PaymentMethod = 'QRIS' | 'Tunai' | 'Transfer Bank' | 'E-Wallet' | 'Kartu Debit/Kredit';

export type WorkspaceTab = 'overview' | 'scanner' | 'split' | 'ledger';

export interface ReceiptLineItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Transaction {
  id: string;
  merchant: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  total: number;
  notes: string;
  source: 'receipt' | 'quick-ai' | 'manual';
  items?: ReceiptLineItem[];
  tax?: number;
  serviceCharge?: number;
  discount?: number;
}

export interface ParsedReceiptResult {
  merchant: string;
  date: string;
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  items: ReceiptLineItem[];
  subtotal: number;
  tax: number;
  serviceCharge: number;
  discount: number;
  total: number;
  savingsTip: string;
  confidenceNote: string;
}

export interface QuickExpenseCandidate {
  merchant: string;
  category: ExpenseCategory;
  paymentMethod: PaymentMethod;
  total: number;
  date: string;
  notes: string;
}

export interface SplitParticipant {
  id: string;
  name: string;
}

export interface SplitBillItem {
  id: string;
  name: string;
  quantity: number;
  totalPrice: number;
  assignedTo: string[]; // participant IDs
}

export interface SplitBillConfig {
  merchant: string;
  date: string;
  tax: number;
  serviceCharge: number;
  discount: number;
  participants: SplitParticipant[];
  items: SplitBillItem[];
}

export interface SplitPersonBreakdown {
  participantId: string;
  name: string;
  itemsSubtotal: number;
  taxShare: number;
  serviceShare: number;
  discountShare: number;
  finalTotal: number;
  itemDetails: Array<{
    itemName: string;
    shareAmount: number;
    sharedWithCount: number;
  }>;
}

export interface SplitBillSummary {
  subtotal: number;
  assignedSubtotal: number;
  unassignedAmount: number;
  grandTotal: number;
  perPerson: SplitPersonBreakdown[];
}

export interface BudgetInsightResponse {
  healthStatus: 'Sehat' | 'Waspada' | 'Perlu Penghematan';
  headline: string;
  summary: string;
  keyFindings: string[];
  actionableTips: Array<{
    title: string;
    description: string;
    estimatedMonthlySavings: number;
  }>;
  watchCategory: string;
}
