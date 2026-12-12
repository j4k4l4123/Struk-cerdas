import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

const ALLOWED_CATEGORIES = [
  'Makanan & Minuman',
  'Belanja Harian',
  'Transportasi',
  'Tagihan & Utilitas',
  'Kesehatan',
  'Hiburan & Gaya Hidup',
  'Lainnya',
] as const;

const ALLOWED_PAYMENTS = [
  'QRIS',
  'Tunai',
  'Transfer Bank',
  'E-Wallet',
  'Kartu Debit/Kredit',
] as const;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY belum terkonfigurasi di server. Pastikan secret GEMINI_API_KEY tersedia di Google AI Studio atau variabel lingkungan Cloud Run.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const status = (error as { status?: number })?.status;
      const retryable = status === 429 || status === 503 || status === 500;
      if (!retryable || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}

function normalizeCategory(value: unknown): (typeof ALLOWED_CATEGORIES)[number] {
  if (typeof value === 'string') {
    const match = ALLOWED_CATEGORIES.find(
      (cat) => cat.toLowerCase() === value.trim().toLowerCase()
    );
    if (match) return match;
  }
  return 'Lainnya';
}

function normalizePayment(value: unknown): (typeof ALLOWED_PAYMENTS)[number] {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower.includes('qris')) return 'QRIS';
    if (lower.includes('tunai') || lower.includes('cash')) return 'Tunai';
    if (lower.includes('transfer') || lower.includes('bca') || lower.includes('va')) {
      return 'Transfer Bank';
    }
    if (
      lower.includes('wallet') ||
      lower.includes('gopay') ||
      lower.includes('ovo') ||
      lower.includes('dana') ||
      lower.includes('shopeepay')
    ) {
      return 'E-Wallet';
    }
    if (lower.includes('kartu') || lower.includes('debit') || lower.includes('kredit')) {
      return 'Kartu Debit/Kredit';
    }
    const exact = ALLOWED_PAYMENTS.find((p) => p.toLowerCase() === lower);
    if (exact) return exact;
  }
  return 'QRIS';
}

function normalizeDate(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

export async function analyzeReceiptImage(base64Data: string, mimeType: string) {
  const ai = getClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          {
            text:
              'Analisis foto struk atau nota belanja Indonesia ini secara teliti. ' +
              'Ekstrak nama toko/merchant, tanggal transaksi (format YYYY-MM-DD), kategori pengeluaran paling sesuai, ' +
              'metode pembayaran, seluruh daftar item beserta jumlah (quantity), harga satuan, dan harga total per baris dalam Rupiah (angka bulat tanpa titik/koma). ' +
              'Ekstrak juga subtotal, pajak (PB1/PPN), biaya servis (service charge), diskon (angka positif bila ada potongan), dan total akhir. ' +
              'Berikan 1 saran penghematan praktis dalam Bahasa Indonesia yang relevan dengan item di struk ini.',
          },
        ],
      },
      config: {
        systemInstruction:
          'Anda adalah asisten akuntansi ritel Indonesia yang sangat presisi. ' +
          'Selalu konversi nominal format Indonesia (seperti 44.000 atau 174,800) menjadi bilangan bulat Rupiah (44000, 174800). ' +
          'Jangan mengarang item yang tidak terlihat di struk. Jika suatu angka tidak tercantum (misal pajak atau diskon), isi 0.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            merchant: { type: Type.STRING, description: 'Nama toko, kafe, atau restoran.' },
            date: {
              type: Type.STRING,
              description: 'Tanggal transaksi format YYYY-MM-DD.',
            },
            category: {
              type: Type.STRING,
              description:
                'Salah satu dari: Makanan & Minuman, Belanja Harian, Transportasi, Tagihan & Utilitas, Kesehatan, Hiburan & Gaya Hidup, Lainnya.',
            },
            paymentMethod: {
              type: Type.STRING,
              description:
                'Salah satu dari: QRIS, Tunai, Transfer Bank, E-Wallet, Kartu Debit/Kredit.',
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  quantity: { type: Type.INTEGER },
                  unitPrice: { type: Type.INTEGER },
                  totalPrice: { type: Type.INTEGER },
                },
                required: ['name', 'quantity', 'unitPrice', 'totalPrice'],
              },
            },
            subtotal: { type: Type.INTEGER },
            tax: { type: Type.INTEGER },
            serviceCharge: { type: Type.INTEGER },
            discount: { type: Type.INTEGER },
            total: { type: Type.INTEGER },
            savingsTip: {
              type: Type.STRING,
              description: 'Satu kalimat saran penghematan singkat dan konkret dalam Bahasa Indonesia.',
            },
            confidenceNote: {
              type: Type.STRING,
              description: 'Catatan singkat kejelasan pembacaan struk.',
            },
          },
          required: [
            'merchant',
            'date',
            'category',
            'paymentMethod',
            'items',
            'subtotal',
            'tax',
            'serviceCharge',
            'discount',
            'total',
            'savingsTip',
            'confidenceNote',
          ],
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems.map((item, idx) => {
    const obj = item as Record<string, unknown>;
    const quantity = Math.max(1, Math.round(Number(obj.quantity) || 1));
    const totalPrice = Math.max(0, Math.round(Number(obj.totalPrice) || 0));
    const unitPrice = Math.max(
      0,
      Math.round(Number(obj.unitPrice) || Math.round(totalPrice / quantity))
    );
    return {
      id: `item-${Date.now()}-${idx}`,
      name: String(obj.name || `Item ${idx + 1}`).trim(),
      quantity,
      unitPrice,
      totalPrice: totalPrice || unitPrice * quantity,
    };
  });

  const computedSubtotal = items.reduce((sum, i) => sum + i.totalPrice, 0);
  const subtotal = Math.max(0, Math.round(Number(raw.subtotal) || computedSubtotal));
  const tax = Math.max(0, Math.round(Number(raw.tax) || 0));
  const serviceCharge = Math.max(0, Math.round(Number(raw.serviceCharge) || 0));
  const discount = Math.max(0, Math.round(Math.abs(Number(raw.discount) || 0)));
  const total = Math.max(
    0,
    Math.round(Number(raw.total) || Math.max(0, subtotal + tax + serviceCharge - discount))
  );

  return {
    merchant: String(raw.merchant || 'Struk Belanja').trim(),
    date: normalizeDate(raw.date),
    category: normalizeCategory(raw.category),
    paymentMethod: normalizePayment(raw.paymentMethod),
    items,
    subtotal,
    tax,
    serviceCharge,
    discount,
    total,
    savingsTip: String(
      raw.savingsTip ||
        'Bandingkan harga per satuan dan manfaatkan promo member untuk kebutuhan rutin.'
    ).trim(),
    confidenceNote: String(
      raw.confidenceNote || 'Seluruh baris utama pada struk berhasil terbaca.'
    ).trim(),
  };
}

export async function parseNaturalExpenseText(text: string, referenceDate: string) {
  const ai = getClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Tanggal referensi hari ini: ${referenceDate}.\nCatatan pengeluaran pengguna: "${text}"`,
      config: {
        systemInstruction:
          'Anda adalah asisten pencatat keuangan pribadi berbahasa Indonesia. ' +
          'Ubah kalimat santai pengguna menjadi daftar transaksi terstruktur. ' +
          'Pahami singkatan lokal Indonesia seperti "rb"/"k" = 1.000, "jt" = 1.000.000, "gopay/ovo/dana" = E-Wallet, "qris" = QRIS, "tf" = Transfer Bank. ' +
          'Pecah menjadi beberapa item terpisah jika pengguna menyebutkan lebih dari satu pengeluaran dalam satu kalimat.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            expenses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  merchant: {
                    type: Type.STRING,
                    description: 'Nama tempat atau deskripsi ringkas pengeluaran.',
                  },
                  category: {
                    type: Type.STRING,
                    description:
                      'Salah satu dari: Makanan & Minuman, Belanja Harian, Transportasi, Tagihan & Utilitas, Kesehatan, Hiburan & Gaya Hidup, Lainnya.',
                  },
                  paymentMethod: {
                    type: Type.STRING,
                    description:
                      'Salah satu dari: QRIS, Tunai, Transfer Bank, E-Wallet, Kartu Debit/Kredit.',
                  },
                  total: {
                    type: Type.INTEGER,
                    description: 'Nominal bulat dalam Rupiah.',
                  },
                  date: {
                    type: Type.STRING,
                    description: 'Format YYYY-MM-DD sesuai konteks kalimat atau tanggal referensi.',
                  },
                  notes: {
                    type: Type.STRING,
                    description: 'Detail tambahan singkat.',
                  },
                },
                required: ['merchant', 'category', 'paymentMethod', 'total', 'date', 'notes'],
              },
            },
          },
          required: ['expenses'],
        },
      },
    })
  );

  const parsed = JSON.parse((response.text ?? '{"expenses":[]}').trim()) as {
    expenses?: Array<Record<string, unknown>>;
  };
  const expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];

  return {
    expenses: expenses
      .map((item) => ({
        merchant: String(item.merchant || 'Pengeluaran Harian').trim(),
        category: normalizeCategory(item.category),
        paymentMethod: normalizePayment(item.paymentMethod),
        total: Math.max(0, Math.round(Number(item.total) || 0)),
        date: normalizeDate(item.date || referenceDate),
        notes: String(item.notes || '').trim(),
      }))
      .filter((item) => item.total > 0),
  };
}

export async function generateBudgetInsights(payload: {
  monthlyBudget: number;
  totalSpent: number;
  categoryBreakdown: Array<{ category: string; total: number; count: number; percentage: number }>;
  recentTransactions: Array<{ merchant: string; category: string; total: number; date: string }>;
}) {
  const ai = getClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents:
        'Analisis data keuangan harian berikut dan berikan ringkasan serta rencana penghematan praktis dalam Bahasa Indonesia:\n' +
        JSON.stringify(payload, null, 2),
      config: {
        systemInstruction:
          'Anda adalah perencana keuangan personal Indonesia yang empatik, praktis, dan berbasis angka nyata. ' +
          'Gunakan data aktual yang dikirim pengguna, sebutkan kategori dan nominal spesifik, hindari nasihat generik, ' +
          'dan pastikan estimasi penghematan bulanan realistis berdasarkan pengeluaran aktual.',
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            healthStatus: {
              type: Type.STRING,
              description: 'Harus salah satu dari: Sehat, Waspada, Perlu Penghematan.',
            },
            headline: {
              type: Type.STRING,
              description: 'Kalimat ringkasan utama maksimal 12 kata.',
            },
            summary: {
              type: Type.STRING,
              description: 'Analisis ringkas 2-3 kalimat mengenai kondisi anggaran saat ini.',
            },
            keyFindings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '3 temuan spesifik berdasarkan data transaksi pengguna.',
            },
            actionableTips: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  estimatedMonthlySavings: { type: Type.INTEGER },
                },
                required: ['title', 'description', 'estimatedMonthlySavings'],
              },
              description: '3 langkah penghematan konkret untuk 7 hari ke depan.',
            },
            watchCategory: {
              type: Type.STRING,
              description: 'Satu kategori yang paling perlu dipantau.',
            },
          },
          required: [
            'healthStatus',
            'headline',
            'summary',
            'keyFindings',
            'actionableTips',
            'watchCategory',
          ],
        },
      },
    })
  );

  const raw = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  const validStatuses = ['Sehat', 'Waspada', 'Perlu Penghematan'] as const;
  const healthStatus = validStatuses.includes(raw.healthStatus as (typeof validStatuses)[number])
    ? (raw.healthStatus as (typeof validStatuses)[number])
    : payload.totalSpent / Math.max(1, payload.monthlyBudget) > 0.85
      ? 'Perlu Penghematan'
      : 'Sehat';

  return {
    healthStatus,
    headline: String(raw.headline || 'Ringkasan Kondisi Anggaran Bulan Ini').trim(),
    summary: String(raw.summary || '').trim(),
    keyFindings: Array.isArray(raw.keyFindings)
      ? raw.keyFindings.map((item) => String(item).trim()).filter(Boolean).slice(0, 4)
      : [],
    actionableTips: Array.isArray(raw.actionableTips)
      ? raw.actionableTips
          .map((tip) => {
            const obj = tip as Record<string, unknown>;
            return {
              title: String(obj.title || 'Langkah Hemat').trim(),
              description: String(obj.description || '').trim(),
              estimatedMonthlySavings: Math.max(
                0,
                Math.round(Number(obj.estimatedMonthlySavings) || 0)
              ),
            };
          })
          .slice(0, 3)
      : [],
    watchCategory: String(raw.watchCategory || 'Makanan & Minuman').trim(),
  };
}
