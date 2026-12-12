import type { SplitBillConfig, Transaction } from '../types/finance';

export const DEFAULT_MONTHLY_BUDGET = 3500000;

export interface SampleReceiptAsset {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  categoryHint: string;
}

export const SAMPLE_RECEIPTS: SampleReceiptAsset[] = [
  {
    id: 'cafe-surabaya',
    title: 'Kopi Senja Surabaya',
    subtitle: 'Makan & ngopi bareng · PB1 10% + Service 5% · Rp174.800',
    imageUrl: '/src/assets/images/sample_receipt_cafe_1797053709274.jpg',
    categoryHint: 'Cocok untuk uji Pindai Struk + Patungan',
  },
  {
    id: 'mart-surabaya',
    title: 'Pasar Segar Mart Surabaya',
    subtitle: 'Belanja kebutuhan dapur · Diskon Member · Rp190.000',
    imageUrl: '/src/assets/images/sample_receipt_mart_1797053710341.jpg',
    categoryHint: 'Cocok untuk uji Pindai Struk + Catat Anggaran',
  },
];

export const QUICK_EXPENSE_EXAMPLES: string[] = [
  'Beli es kopi susu 22rb, parkir 3rb, sama makan siang soto ayam 28rb pakai QRIS',
  'Isi bensin Pertamax 50rb tunai dan beli obat flu di apotek 34rb pakai e-wallet',
  'Bayar WiFi kos 185rb transfer bank sama beli galon air 21rb tunai',
];

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'seed-1',
    merchant: 'Warung Soto Lamongan Cak Har',
    date: '2026-12-11',
    category: 'Makanan & Minuman',
    paymentMethod: 'QRIS',
    total: 42000,
    notes: 'Soto ayam daging + es jeruk',
    source: 'quick-ai',
  },
  {
    id: 'seed-2',
    merchant: 'Pasar Segar Mart Surabaya',
    date: '2026-12-10',
    category: 'Belanja Harian',
    paymentMethod: 'Tunai',
    total: 190000,
    notes: 'Beras 5kg, minyak goreng, susu UHT, telur, sabun cuci piring',
    source: 'receipt',
    discount: 5000,
    items: [
      { id: 's2-1', name: 'Beras Ramos 5kg', quantity: 1, unitPrice: 74500, totalPrice: 74500 },
      { id: 's2-2', name: 'Minyak Goreng 2L', quantity: 1, unitPrice: 36000, totalPrice: 36000 },
      { id: 's2-3', name: 'Susu UHT 1L', quantity: 2, unitPrice: 19500, totalPrice: 39000 },
      { id: 's2-4', name: 'Telur Ayam 1kg', quantity: 1, unitPrice: 29500, totalPrice: 29500 },
      { id: 's2-5', name: 'Sabun Cuci Piring', quantity: 1, unitPrice: 16000, totalPrice: 16000 },
    ],
  },
  {
    id: 'seed-3',
    merchant: 'SPBU Pertamina Darmo',
    date: '2026-12-09',
    category: 'Transportasi',
    paymentMethod: 'E-Wallet',
    total: 65000,
    notes: 'Isi bensin motor mingguan',
    source: 'manual',
  },
  {
    id: 'seed-4',
    merchant: 'PLN Token Listrik Prabayar',
    date: '2026-12-08',
    category: 'Tagihan & Utilitas',
    paymentMethod: 'Transfer Bank',
    total: 202500,
    notes: 'Token listrik rumah bulan Desember',
    source: 'manual',
  },
  {
    id: 'seed-5',
    merchant: 'Kedai Kopi Tunjungan',
    date: '2026-12-07',
    category: 'Makanan & Minuman',
    paymentMethod: 'QRIS',
    total: 54000,
    notes: 'Kopi susu & roti bakar kerja sore',
    source: 'quick-ai',
  },
  {
    id: 'seed-6',
    merchant: 'Apotek K-24 Gubeng',
    date: '2026-12-06',
    category: 'Kesehatan',
    paymentMethod: 'Kartu Debit/Kredit',
    total: 88000,
    notes: 'Vitamin C & obat masuk angin',
    source: 'receipt',
  },
  {
    id: 'seed-7',
    merchant: 'Bioskop XXI Tunjungan Plaza',
    date: '2026-12-05',
    category: 'Hiburan & Gaya Hidup',
    paymentMethod: 'QRIS',
    total: 115000,
    notes: '2 tiket film akhir pekan',
    source: 'manual',
  },
];

export const INITIAL_SPLIT_CONFIG: SplitBillConfig = {
  merchant: 'Kopi Senja Surabaya',
  date: '2026-12-11',
  tax: 15200,
  serviceCharge: 7600,
  discount: 0,
  participants: [
    { id: 'p-1', name: 'Anda' },
    { id: 'p-2', name: 'Budi' },
    { id: 'p-3', name: 'Siti' },
  ],
  items: [
    {
      id: 'sb-1',
      name: '2x Es Kopi Susu Aren',
      quantity: 2,
      totalPrice: 44000,
      assignedTo: ['p-1', 'p-2'],
    },
    {
      id: 'sb-2',
      name: 'Rawon Iga Bakar',
      quantity: 1,
      totalPrice: 58000,
      assignedTo: ['p-1'],
    },
    {
      id: 'sb-3',
      name: 'Nasi Goreng Jawa',
      quantity: 1,
      totalPrice: 38000,
      assignedTo: ['p-3'],
    },
    {
      id: 'sb-4',
      name: '2x Es Teh Tawar',
      quantity: 2,
      totalPrice: 12000,
      assignedTo: ['p-2', 'p-3'],
    },
  ],
};
