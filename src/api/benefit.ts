import { getCorporateToken } from './auth';
import { apiUrl, parseApiError } from './http';

function authHeaders(): Record<string, string> {
  const token = getCorporateToken();
  if (!token) throw new Error('Sessão expirada.');
  return { Authorization: `Bearer ${token}` };
}

export type BenefitPolicySummary = {
  bounds: { min: number; max: number; defaultAmount: number };
  currentAmount: number;
  currentEffectiveMonth: string;
  schedules: Array<{
    id: string;
    effectiveMonth: string;
    amountPerEmployee: number;
    createdAt: string;
  }>;
  nextScheduled: { effectiveMonth: string; amountPerEmployee: number } | null;
};

export async function fetchBenefitPolicy(): Promise<BenefitPolicySummary> {
  const res = await fetch(apiUrl('/api/corporate/benefit-policy'), {
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(await parseApiError(res, 'Não foi possível carregar a política de benefício.'));
  return res.json();
}

export async function createBenefitSchedule(body: {
  effectiveMonth: string;
  amountPerEmployee: number;
}): Promise<unknown> {
  const res = await fetch(apiUrl('/api/corporate/benefit-schedule'), {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await parseApiError(res, 'Não foi possível agendar o benefício.'));
  return res.json();
}