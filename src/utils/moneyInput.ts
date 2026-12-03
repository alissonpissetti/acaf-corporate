/** Entrada monetária BRL: apenas dígitos = centavos (ex.: "4490" → R$ 44,90). */

export function digitsFromAmount(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return '';
  return String(Math.round(amount * 100));
}

export function formatBrlInputFromDigits(digits: string): string {
  const raw = digits.replace(/\D/g, '');
  if (!raw) return '';
  const cents = Number.parseInt(raw, 10);
  if (!Number.isFinite(cents)) return '';
  const value = cents / 100;
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function parseBrlInputDigits(digits: string): number | null {
  const raw = digits.replace(/\D/g, '');
  if (!raw) return null;
  const cents = Number.parseInt(raw, 10);
  if (!Number.isFinite(cents)) return null;
  return Math.round(cents) / 100;
}

export function mergeMoneyDigitsOnInput(nextRaw: string, maxDigits = 9): string {
  return nextRaw.replace(/\D/g, '').slice(0, maxDigits);
}