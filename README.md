# StrukCerdas — AI Keuangan & Pemindai Struk Harian

Aplikasi web berbasis kecerdasan buatan (Google Gemini API) untuk membantu masyarakat mencatat pengeluaran harian, memindai foto struk belanja secara multimodal, menghitung patungan (*split bill*) adil, dan memantau anggaran bulanan tanpa hambatan login.

---

## Problem Statement

Banyak mahasiswa, pekerja kantoran, dan keluarga muda di Indonesia kesulitan mencatat pengeluaran harian secara konsisten karena:
- Struk belanja dan nota makan sering menumpuk atau hilang sehingga pencatatan manual terasa merepotkan.
- Pengeluaran kecil harian (kopi, parkir, makan siang, belanja dapur) sering terlewat hingga anggaran bulanan bocor tanpa disadari.
- Membagi tagihan makan bareng (*split bill*) yang mencakup pajak PB1, biaya servis, dan diskon sering menimbulkan salah hitung atau ketidakadilan pembagian.

**Target Pengguna**: Mahasiswa, pekerja muda, anak kos, dan keluarga muda yang ingin mengelola keuangan harian dengan cepat dan praktis.

---

## Solution & Features

**StrukCerdas** memanfaatkan **Gemini 4 Hydrogen (`gemini-4-hydrogen`)** melalui SDK `@google/genai` (sisi server) dengan kemampuan **multimodal**, **system instructions**, dan **structured JSON outputs (`responseSchema`)**:

1. **Pemindai Struk Multimodal (`/api/analyze-receipt`)**
   - Pilih foto struk dari galeri, ambil langsung dari kamera HP, atau uji 1-klik menggunakan 2 contoh struk nyata.
   - Gemini mengekstrak nama toko, tanggal, kategori, metode bayar, setiap item & harga, pajak PB1/PPN, biaya servis, diskon, total akhir, dan saran penghematan personal.
2. **Catat Cepat Bahasa Sehari-hari (`/api/parse-expense`)**
   - Ketik kalimat santai Bahasa Indonesia (misalnya *"beli es kopi susu 22rb, parkir 3rb, makan soto 28rb pakai QRIS"*).
   - AI memecahnya menjadi beberapa transaksi terstruktur siap simpan.
3. **Kalkulator Patungan Adil (Split Bill)**
   - Kirim langsung daftar menu hasil pindai struk ke kalkulator patungan.
   - Pilih pemesan per menu (atau bagi rata), pajak & servis terbagi otomatis secara proporsional, lalu salin ringkasan siap kirim ke **WhatsApp**.
4. **Riwayat Transaksi, Target Anggaran & Pelatih Anggaran AI (`/api/budget-insights`)**
   - Pencarian & filter berdasarkan kategori dan metode pembayaran, ekspor **CSV**, pengaturan target anggaran bulanan, serta rekomendasi penghematan mingguan dari Gemini AI berdasarkan data pengeluaran nyata.
5. **Akses Instan Tanpa Login**
   - Langsung dapat digunakan dan diuji tanpa paywall atau registrasi; data tersimpan otomatis di `localStorage` browser dengan fitur *Reset Data Contoh*.

---

## Tech Stack

- **AI**: Google Gemini API (`@google/genai`), model `gemini-4-hydrogen` (multimodal vision, system instructions, structured JSON schema)
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React
- **Backend**: Node.js 22, Express (`server.ts`)
- **Deployment**: Docker & Google Cloud Run

---

## Menjalankan Secara Lokal

1. Pastikan Node.js 22+ terpasang.
2. Salin `.env.example` menjadi `.env` dan isi `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Instal dependensi dan jalankan server pengembangan:
   ```bash
   npm install
   npm run dev
   ```
4. Buka `http://localhost:3000` di browser.

## Deploy ke Google Cloud Run

Anda dapat langsung menggunakan tombol **Deploy to Cloud Run** di Google AI Studio, atau deploy mandiri menggunakan `Dockerfile`:

```bash
gcloud run deploy strukcerdas \
  --source . \
  --region asia-southeast2 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```
