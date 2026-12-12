import React, { useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Image as ImageIcon,
  Loader2,
  Plus,
  ReceiptText,
  ScanLine,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type {
  ExpenseCategory,
  ParsedReceiptResult,
  PaymentMethod,
  ReceiptLineItem,
  SplitBillConfig,
  Transaction,
} from '../types/finance';
import { SAMPLE_RECEIPTS } from '../data/seedData';
import { analyzeReceiptApi } from '../services/api';
import { EXPENSE_CATEGORIES, PAYMENT_METHODS, formatIDR } from '../utils/finance';

interface ReceiptScannerViewProps {
  onSaveTransaction: (tx: Omit<Transaction, 'id'>) => void;
  onSendToSplitBill: (config: SplitBillConfig) => void;
}

async function urlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Gagal memuat gambar contoh struk.');
  }
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      resolve({ base64, mimeType: blob.type || 'image/jpeg' });
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(blob);
  });
}

function isLikelyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|heic|heif|bmp|gif)$/i.test(file.name || '');
}

function readFileRaw(file: File): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      const inferredMime =
        file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
      resolve({
        dataUrl,
        base64,
        mimeType: inferredMime,
      });
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar yang dipilih.'));
    reader.readAsDataURL(file);
  });
}

async function prepareImageFile(
  file: File
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const raw = await readFileRaw(file);

  // Compress/resize large mobile gallery photos to keep receipt OCR crisp and fast
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return raw;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round(img.width * scale));
        const targetH = Math.max(1, Math.round(img.height * scale));

        const needsResize = scale < 1 || file.size > 1_500_000 || raw.mimeType === 'image/png';
        if (!needsResize) {
          resolve(raw);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.88);
        const compressedBase64 = compressedUrl.split(',')[1] || '';
        if (compressedBase64) {
          resolve({
            dataUrl: compressedUrl,
            base64: compressedBase64,
            mimeType: 'image/jpeg',
          });
        } else {
          resolve(raw);
        }
      } catch {
        resolve(raw);
      }
    };
    img.onerror = () => resolve(raw);
    img.src = raw.dataUrl;
  });
}

export const ReceiptScannerView: React.FC<ReceiptScannerViewProps> = ({
  onSaveTransaction,
  onSendToSplitBill,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(
    null
  );
  const [selectedSampleId, setSelectedSampleId] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedReceiptResult | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [savedNotice, setSavedNotice] = useState(false);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!isLikelyImageFile(file)) {
      setErrorMessage('Mohon unggah file gambar struk (JPG, PNG, WEBP, atau HEIC).');
      return;
    }
    setErrorMessage(null);
    setParsed(null);
    setSavedNotice(false);
    setSelectedSampleId(null);
    try {
      const { dataUrl, base64, mimeType } = await prepareImageFile(file);
      setPreviewUrl(dataUrl);
      setImagePayload({ base64, mimeType });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal membaca file.');
    }
  };

  const handleSelectSample = async (sampleId: string, imageUrl: string) => {
    setErrorMessage(null);
    setParsed(null);
    setSavedNotice(false);
    setSelectedSampleId(sampleId);
    setPreviewUrl(imageUrl);
    try {
      const payload = await urlToBase64(imageUrl);
      setImagePayload(payload);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal menyiapkan contoh struk.'
      );
    }
  };

  const handleAnalyze = async () => {
    if (!imagePayload) {
      setErrorMessage('Pilih foto struk atau gunakan salah satu contoh struk terlebih dahulu.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    setSavedNotice(false);
    try {
      const result = await analyzeReceiptApi(imagePayload.base64, imagePayload.mimeType);
      setParsed(result);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Gagal menganalisis struk. Pastikan koneksi dan layanan AI tersedia.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const updateParsedField = <K extends keyof ParsedReceiptResult>(
    key: K,
    value: ParsedReceiptResult[K]
  ) => {
    setParsed((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      if (key === 'tax' || key === 'serviceCharge' || key === 'discount') {
        const sub = next.items.reduce((sum, item) => sum + item.totalPrice, 0);
        next.subtotal = sub;
        next.total = Math.max(0, sub + next.tax + next.serviceCharge - next.discount);
      }
      return next;
    });
  };

  const updateLineItem = (
    itemId: string,
    field: keyof ReceiptLineItem,
    rawValue: string | number
  ) => {
    setParsed((prev) => {
      if (!prev) return prev;
      const items = prev.items.map((item) => {
        if (item.id !== itemId) return item;
        if (field === 'name') {
          return { ...item, name: String(rawValue) };
        }
        const num = Math.max(0, Math.round(Number(rawValue) || 0));
        if (field === 'quantity') {
          const qty = Math.max(1, num);
          return { ...item, quantity: qty, totalPrice: qty * item.unitPrice };
        }
        if (field === 'totalPrice') {
          return {
            ...item,
            totalPrice: num,
            unitPrice: Math.round(num / Math.max(1, item.quantity)),
          };
        }
        return item;
      });
      const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
      const total = Math.max(0, subtotal + prev.tax + prev.serviceCharge - prev.discount);
      return { ...prev, items, subtotal, total };
    });
  };

  const addLineItem = () => {
    setParsed((prev) => {
      if (!prev) return prev;
      const newItem: ReceiptLineItem = {
        id: `manual-item-${Date.now()}`,
        name: 'Item Tambahan',
        quantity: 1,
        unitPrice: 0,
        totalPrice: 0,
      };
      return { ...prev, items: [...prev.items, newItem] };
    });
  };

  const removeLineItem = (itemId: string) => {
    setParsed((prev) => {
      if (!prev) return prev;
      const items = prev.items.filter((i) => i.id !== itemId);
      const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
      const total = Math.max(0, subtotal + prev.tax + prev.serviceCharge - prev.discount);
      return { ...prev, items, subtotal, total };
    });
  };

  const handleSaveToLedger = () => {
    if (!parsed) return;
    const summaryItems = parsed.items
      .slice(0, 4)
      .map((i) => i.name)
      .join(', ');
    onSaveTransaction({
      merchant: parsed.merchant || 'Struk Belanja',
      date: parsed.date,
      category: parsed.category,
      paymentMethod: parsed.paymentMethod,
      total: parsed.total,
      notes: summaryItems || 'Hasil pindai struk AI',
      source: 'receipt',
      items: parsed.items,
      tax: parsed.tax,
      serviceCharge: parsed.serviceCharge,
      discount: parsed.discount,
    });
    setSavedNotice(true);
  };

  const handleTransferToSplit = () => {
    if (!parsed) return;
    onSendToSplitBill({
      merchant: parsed.merchant,
      date: parsed.date,
      tax: parsed.tax,
      serviceCharge: parsed.serviceCharge,
      discount: parsed.discount,
      participants: [
        { id: 'p-1', name: 'Anda' },
        { id: 'p-2', name: 'Teman 1' },
      ],
      items: parsed.items.map((item, idx) => ({
        id: `split-${Date.now()}-${idx}`,
        name: item.quantity > 1 ? `${item.quantity}x ${item.name}` : item.name,
        quantity: item.quantity,
        totalPrice: item.totalPrice,
        assignedTo: ['p-1'],
      })),
    });
  };

  return (
    <div className="space-y-6">
      <section className="space-y-1.5 max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 balance-text">
          Pemindai Struk Multimodal
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Unggah foto struk belanja atau coba contoh struk nyata di bawah. Gemini AI membaca setiap
          item, pajak PB1, biaya servis, serta menyusun data terstruktur siap simpan atau patungan.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Image Upload + Built-in Sample Receipts */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">1. Pilih atau Unggah Struk</h2>
              <label
                htmlFor="receipt-gallery-input"
                className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
              >
                Buka Galeri
              </label>
            </div>

            {/* Gallery / File picker input (no capture attribute so mobile shows photo library) */}
            <input
              id="receipt-gallery-input"
              type="file"
              accept="image/*"
              aria-label="Pilih foto struk dari galeri atau file"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
              className="sr-only"
            />

            {/* Direct rear camera input for mobile snap */}
            <input
              id="receipt-camera-input"
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Ambil foto struk langsung dari kamera"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
              className="sr-only"
            />

            <label
              htmlFor="receipt-gallery-input"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              className="w-full flex flex-col items-center justify-center gap-2.5 px-4 py-6 border border-dashed border-slate-300 rounded-lg bg-slate-50/70 hover:bg-slate-50 hover:border-teal-600 transition-colors text-center cursor-pointer"
            >
              <Upload className="w-6 h-6 text-slate-500" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-slate-800">
                  Pilih foto dari galeri atau seret ke sini
                </p>
                <p className="text-xs text-slate-500">Mendukung JPG, PNG, WEBP, HEIC</p>
              </div>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label
                htmlFor="receipt-gallery-input"
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ImageIcon className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Pilih Galeri</span>
              </label>
              <label
                htmlFor="receipt-camera-input"
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                <span>Kamera Langsung</span>
              </label>
            </div>
          </div>

          {/* One-Click Real Sample Receipts for Instant Judge Demo */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-slate-500">
              Atau uji langsung dengan contoh struk nyata:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {SAMPLE_RECEIPTS.map((sample) => {
                const isSelected = selectedSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectSample(sample.id, sample.imageUrl)}
                    className={`flex items-center gap-3 p-3 text-left rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-12 h-16 rounded overflow-hidden bg-slate-100 shrink-0 border border-slate-200 flex items-center justify-center">
                      {brokenImages[sample.id] ? (
                        <ImageIcon className="w-5 h-5 text-slate-400" aria-hidden="true" />
                      ) : (
                        <img
                          src={sample.imageUrl}
                          alt={`Contoh struk ${sample.title}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({ ...prev, [sample.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {sample.title}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-2">{sample.subtitle}</p>
                      <p className="text-[11px] text-teal-700 font-medium">{sample.categoryHint}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Receipt Preview */}
          {previewUrl && (
            <div className="pt-4 border-t border-slate-200 space-y-4">
              <div className="aspect-[3/4] max-h-80 w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                <img
                  src={previewUrl}
                  alt="Pratinjau foto struk yang akan dianalisis"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              </div>

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Membaca struk dengan Gemini AI...</span>
                  </>
                ) : (
                  <>
                    <ScanLine className="w-4 h-4" aria-hidden="true" />
                    <span>Analisis Struk dengan Gemini AI</span>
                  </>
                )}
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}
        </section>

        {/* Right Column: Structured Extraction Result & Editable Review */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900">
              2. Hasil Ekstraksi Terstruktur
            </h2>
            {parsed && (
              <span className="text-xs text-slate-500">
                {parsed.items.length} item · dapat disunting sebelum disimpan
              </span>
            )}
          </div>

          {isAnalyzing ? (
            <div className="space-y-4 py-4" aria-busy="true" aria-label="Memuat hasil ekstraksi">
              <div className="grid grid-cols-2 gap-4">
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
              </div>
              <div className="space-y-2 pt-3 border-t border-slate-200">
                <div className="h-9 bg-slate-100 rounded animate-pulse" />
                <div className="h-9 bg-slate-100 rounded animate-pulse" />
                <div className="h-9 bg-slate-100 rounded animate-pulse" />
              </div>
            </div>
          ) : !parsed ? (
            <div className="py-16 px-4 text-center space-y-3 border border-dashed border-slate-200 rounded-lg">
              <ReceiptText className="w-9 h-9 text-slate-300 mx-auto" aria-hidden="true" />
              <div className="space-y-1 max-w-md mx-auto">
                <p className="text-sm font-medium text-slate-800">
                  Belum ada struk yang dianalisis
                </p>
                <p className="text-xs text-slate-500">
                  Pilih salah satu contoh struk di panel kiri atau unggah foto struk Anda, lalu klik
                  &ldquo;Analisis Struk dengan Gemini AI&rdquo; untuk mengekstrak seluruh rincian
                  secara otomatis.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Editable Header Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="receipt-merchant"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Nama Toko / Merchant
                  </label>
                  <input
                    id="receipt-merchant"
                    type="text"
                    value={parsed.merchant}
                    onChange={(e) => updateParsedField('merchant', e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="receipt-date" className="block text-xs font-medium text-slate-600">
                    Tanggal Transaksi
                  </label>
                  <input
                    id="receipt-date"
                    type="date"
                    value={parsed.date}
                    onChange={(e) => updateParsedField('date', e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="receipt-category"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Kategori
                  </label>
                  <select
                    id="receipt-category"
                    value={parsed.category}
                    onChange={(e) =>
                      updateParsedField('category', e.target.value as ExpenseCategory)
                    }
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="receipt-payment"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Metode Pembayaran
                  </label>
                  <select
                    id="receipt-payment"
                    value={parsed.paymentMethod}
                    onChange={(e) =>
                      updateParsedField('paymentMethod', e.target.value as PaymentMethod)
                    }
                    className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Extracted Line Items Table */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-700">Rincian Item Belanja</h3>
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah Baris</span>
                  </button>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-3">Nama Item</th>
                        <th className="py-2.5 px-2 w-16 text-right">Jml</th>
                        <th className="py-2.5 px-3 w-36 text-right">Total (Rp)</th>
                        <th className="py-2.5 px-2 w-10">
                          <span className="sr-only">Aksi</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {parsed.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              aria-label="Nama item"
                              value={item.name}
                              onChange={(e) => updateLineItem(item.id, 'name', e.target.value)}
                              className="w-full px-2 py-1 text-sm text-slate-900 border border-transparent hover:border-slate-200 focus:border-teal-600 focus:outline-none rounded"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min={1}
                              aria-label={`Jumlah ${item.name}`}
                              value={item.quantity}
                              onChange={(e) => updateLineItem(item.id, 'quantity', e.target.value)}
                              className="w-full px-2 py-1 text-right text-sm font-mono tabular-nums text-slate-900 border border-transparent hover:border-slate-200 focus:border-teal-600 focus:outline-none rounded"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min={0}
                              aria-label={`Harga total ${item.name}`}
                              value={item.totalPrice}
                              onChange={(e) =>
                                updateLineItem(item.id, 'totalPrice', e.target.value)
                              }
                              className="w-full px-2 py-1 text-right text-sm font-mono tabular-nums text-slate-900 border border-transparent hover:border-slate-200 focus:border-teal-600 focus:outline-none rounded"
                            />
                          </td>
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              aria-label={`Hapus item ${item.name}`}
                              onClick={() => removeLineItem(item.id)}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tax, Service, Discount & Grand Total */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="space-y-1">
                  <label htmlFor="receipt-tax" className="block text-xs font-medium text-slate-600">
                    Pajak (PB1 / PPN)
                  </label>
                  <input
                    id="receipt-tax"
                    type="number"
                    min={0}
                    value={parsed.tax}
                    onChange={(e) => updateParsedField('tax', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="receipt-service"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Biaya Servis
                  </label>
                  <input
                    id="receipt-service"
                    type="number"
                    min={0}
                    value={parsed.serviceCharge}
                    onChange={(e) =>
                      updateParsedField('serviceCharge', Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="receipt-discount"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Diskon / Potongan
                  </label>
                  <input
                    id="receipt-discount"
                    type="number"
                    min={0}
                    value={parsed.discount}
                    onChange={(e) =>
                      updateParsedField('discount', Math.max(0, Number(e.target.value) || 0))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Total Akhir Struk</p>
                  <p className="text-xs text-slate-500 mt-0.5">{parsed.confidenceNote}</p>
                </div>
                <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                  {formatIDR(parsed.total)}
                </p>
              </div>

              {/* Contextual Savings Tip */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <p className="text-xs font-semibold text-teal-800">Saran Hemat untuk Struk Ini</p>
                <p className="text-sm text-slate-700">{parsed.savingsTip}</p>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTransferToSplit}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>Kirim ke Patungan</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveToLedger}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{savedNotice ? 'Tersimpan di Buku Kas' : 'Simpan ke Buku Kas'}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
