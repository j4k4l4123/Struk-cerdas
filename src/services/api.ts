import type {
  BudgetInsightResponse,
  ParsedReceiptResult,
  QuickExpenseCandidate,
} from '../types/finance';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Permintaan gagal dengan status ${response.status}.`);
  }
  return data;
}

export async function analyzeReceiptApi(
  imageBase64: string,
  mimeType: string
): Promise<ParsedReceiptResult> {
  return postJson<ParsedReceiptResult>('/api/analyze-receipt', {
    imageBase64,
    mimeType,
  });
}

export async function parseExpenseTextApi(
  text: string,
  referenceDate: string
): Promise<{ expenses: QuickExpenseCandidate[] }> {
  return postJson<{ expenses: QuickExpenseCandidate[] }>('/api/parse-expense', {
    text,
    referenceDate,
  });
}

export async function fetchBudgetInsightsApi(payload: {
  monthlyBudget: number;
  totalSpent: number;
  categoryBreakdown: Array<{
    category: string;
    total: number;
    count: number;
    percentage: number;
  }>;
  recentTransactions: Array<{
    merchant: string;
    category: string;
    total: number;
    date: string;
  }>;
}): Promise<BudgetInsightResponse> {
  return postJson<BudgetInsightResponse>('/api/budget-insights', payload);
}
