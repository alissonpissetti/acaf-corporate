import type { CompanyDto } from '../api/auth';
import type { PublicInvoiceCheckoutPayerDefaults } from '../api/client';

/** Dados de cobrança derivados do cadastro da empresa (tokenização Asaas). */
export function companyPayerDefaults(company: CompanyDto | null): PublicInvoiceCheckoutPayerDefaults | null {
  if (!company) return null;
  const cnpj = (company.cnpj ?? '').replace(/\D/g, '');
  const phone = (company.phone ?? '').replace(/\D/g, '');
  if (cnpj.length !== 14 || phone.length < 10 || !company.email?.trim()) {
    return null;
  }
  return {
    name: company.tradeName?.trim() || company.legalName,
    email: company.email.trim(),
    cpfCnpj: company.cnpj,
    phone: company.phone ?? phone,
  };
}