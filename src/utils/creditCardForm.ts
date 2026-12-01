import type { PublicInvoiceCheckoutPayerDefaults } from '../api/client';

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

export function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function parseExpiry(expiry: string): { month: string; year: string } | null {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry.trim());
  if (!match) return null;
  return { month: match[1], year: match[2] };
}

export function hasPayerDefaults(defaults: PublicInvoiceCheckoutPayerDefaults | null): boolean {
  if (!defaults) return false;
  const doc = defaults.cpfCnpj.replace(/\D/g, '');
  const phone = defaults.phone.replace(/\D/g, '');
  return (doc.length === 11 || doc.length === 14) && Boolean(defaults.email?.trim()) && phone.length >= 10;
}