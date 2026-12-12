import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeReceiptImage,
  generateBudgetInsights,
  parseNaturalExpenseText,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

function formatErrorResponse(error: unknown): { status: number; message: string } {
  const err = error as { statusCode?: number; status?: number; message?: string };
  const rawMessage = err?.message || 'Terjadi kesalahan saat memproses permintaan AI.';
  if (err?.statusCode) {
    return { status: err.statusCode, message: rawMessage };
  }
  if (err?.status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Kuota permintaan Gemini API sedang penuh. Silakan coba beberapa saat lagi.',
    };
  }
  if (
    err?.status === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message:
        'API key Gemini tidak valid atau tidak memiliki izin. Periksa pengaturan Secrets di Google AI Studio.',
    };
  }
  return { status: 500, message: rawMessage };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'strukcerdas',
      model: 'gemini-4-hydrogen',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/analyze-receipt', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Gambar struk wajib disertakan.' });
        return;
      }

      const normalizedMime = (mimeType || 'image/jpeg').toLowerCase().trim();
      if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
        res.status(400).json({
          error: 'Format gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.',
        });
        return;
      }

      const cleanedBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
      if (!cleanedBase64 || cleanedBase64.length > 14_000_000) {
        res.status(400).json({ error: 'Ukuran gambar terlalu besar (maksimal 10 MB).' });
        return;
      }

      const result = await analyzeReceiptImage(
        cleanedBase64,
        normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime
      );
      res.json(result);
    } catch (error) {
      const { status, message } = formatErrorResponse(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/parse-expense', async (req, res) => {
    try {
      const { text, referenceDate } = req.body as {
        text?: string;
        referenceDate?: string;
      };

      if (!text || typeof text !== 'string' || text.trim().length < 3) {
        res.status(400).json({
          error: 'Tuliskan deskripsi pengeluaran terlebih dahulu (minimal 3 karakter).',
        });
        return;
      }

      if (text.length > 800) {
        res.status(400).json({ error: 'Teks terlalu panjang (maksimal 800 karakter).' });
        return;
      }

      const safeDate =
        typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
          ? referenceDate
          : new Date().toISOString().slice(0, 10);

      const result = await parseNaturalExpenseText(text.trim(), safeDate);
      res.json(result);
    } catch (error) {
      const { status, message } = formatErrorResponse(error);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/budget-insights', async (req, res) => {
    try {
      const { monthlyBudget, totalSpent, categoryBreakdown, recentTransactions } = req.body as {
        monthlyBudget?: number;
        totalSpent?: number;
        categoryBreakdown?: Array<{
          category: string;
          total: number;
          count: number;
          percentage: number;
        }>;
        recentTransactions?: Array<{
          merchant: string;
          category: string;
          total: number;
          date: string;
        }>;
      };

      if (
        typeof monthlyBudget !== 'number' ||
        monthlyBudget <= 0 ||
        !Array.isArray(recentTransactions) ||
        recentTransactions.length === 0
      ) {
        res.status(400).json({
          error: 'Tambahkan minimal satu transaksi dan anggaran bulanan untuk analisis AI.',
        });
        return;
      }

      const result = await generateBudgetInsights({
        monthlyBudget,
        totalSpent: typeof totalSpent === 'number' ? totalSpent : 0,
        categoryBreakdown: Array.isArray(categoryBreakdown) ? categoryBreakdown.slice(0, 10) : [],
        recentTransactions: recentTransactions.slice(0, 20),
      });
      res.json(result);
    } catch (error) {
      const { status, message } = formatErrorResponse(error);
      res.status(status).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`StrukCerdas server listening on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
