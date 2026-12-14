import {
  apiUrl,
  CORPORATE_ONBOARDING_CPF_EXISTS_CODE,
  CORPORATE_ONBOARDING_EMAIL_EXISTS_CODE,
  CORPORATE_ONBOARDING_PHONE_EXISTS_CODE,
  parseApiError,
  parseApiErrorPayload,
} from './http';

const TOKEN_KEY = 'connect_corporate_token';
const USER_KEY = 'connect_corporate_user';
const COMPANY_KEY = 'acaf_corporate_company';

export type CorporateSessionUser = {
  id: string;
  name: string;
  email: string;
  cpf: string | null;
  roles: string[];
  roleLabels: string[];
};

export type CompanyDto = {
  id: string;
  legalName: string;
  tradeName: string;
  cnpj: string;
  email: string;
  phone: string | null;
  status: 'pending' | 'active' | 'suspended';
  enrollmentCode: string | null;
  createdAt: string;
  updatedAt: string;
  managers?: number;
  employees?: number;
};

export type CorporateLoginResult = {
  accessToken: string;
  user: CorporateSessionUser;
  companyIds: string[];
  company: CompanyDto | null;
};

export type CorporateMeResult = {
  user: CorporateSessionUser;
  companyIds: string[];
  company: CompanyDto;
};

export function getCorporateToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setCorporateSession(
  token: string,
  user: CorporateSessionUser,
  company: CompanyDto | null,
): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  if (company) {
    localStorage.setItem(COMPANY_KEY, JSON.stringify(company));
  }
}

export function getCorporateUser(): CorporateSessionUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CorporateSessionUser;
  } catch {
    return null;
  }
}

export function getCorporateCompany(): CompanyDto | null {
  const raw = localStorage.getItem(COMPANY_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as CompanyDto;
  } catch {
    return null;
  }
}

export function clearCorporateSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(COMPANY_KEY);
}

export async function corporateLogin(login: string, password: string): Promise<CorporateLoginResult> {
  const res = await fetch(apiUrl('/api/corporate/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login, password }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Usuário ou senha inválidos.'));
  }

  return res.json() as Promise<CorporateLoginResult>;
}

export type OtpPurpose = 'login' | 'password_reset';

export async function corporateRequestOtp(
  mobilePhone: string,
  purpose: OtpPurpose,
): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch(apiUrl('/api/corporate/auth/otp/request'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobilePhone, purpose }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Não foi possível enviar o código.'));
  }

  return res.json() as Promise<{ ok: boolean; message?: string }>;
}

export async function corporateLoginWithOtp(
  mobilePhone: string,
  code: string,
): Promise<CorporateLoginResult> {
  const res = await fetch(apiUrl('/api/corporate/auth/otp/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobilePhone, code }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Código inválido ou expirado.'));
  }

  return res.json() as Promise<CorporateLoginResult>;
}

export async function corporateResetPasswordWithOtp(
  mobilePhone: string,
  code: string,
  newPassword: string,
): Promise<{ ok: boolean; message?: string }> {
  const res = await fetch(apiUrl('/api/corporate/auth/password/reset'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobilePhone, code, newPassword }),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Não foi possível redefinir a senha.'));
  }

  return res.json() as Promise<{ ok: boolean; message?: string }>;
}

export type CorporateManagerOnboardingPreview = {
  companyId: string;
  companyName: string;
  legalName: string;
  cnpjMasked: string | null;
  expiresAt: string;
  suggestedEmail: string | null;
};

export type CorporateOnboardingRecoveryChannel = 'email' | 'sms';

export type CorporateOnboardingCnpjContactCorrection = {
  name: string;
  email: string;
  mobilePhone: string;
};

export type CorporateOnboardingCnpjRequestResult = {
  ok: true;
  status:
    | 'confirm_contact'
    | 'invite_ready'
    | 'cnpj_not_found'
    | 'check_email'
    | 'check_sms'
    | 'already_configured';
  message: string;
  token?: string;
  expiresAt?: string;
  channels?: CorporateOnboardingRecoveryChannel[];
  companyName?: string | null;
  maskedEmail?: string | null;
  maskedPhone?: string | null;
  contactName?: string | null;
  cooldownSeconds?: number;
  codeTtlSeconds?: number;
};

export type CorporateOnboardingCnpjVerifyResult =
  | { status: 'ok'; token: string; expiresAt: string }
  | { status: 'already_configured'; message: string };

export async function requestCorporateManagerOnboardingCnpjRecovery(
  cnpj: string,
  channel?: CorporateOnboardingRecoveryChannel,
  contactCorrection?: CorporateOnboardingCnpjContactCorrection,
): Promise<CorporateOnboardingCnpjRequestResult> {
  const body: {
    cnpj: string;
    channel?: CorporateOnboardingRecoveryChannel;
    contactCorrection?: CorporateOnboardingCnpjContactCorrection;
  } = { cnpj };
  if (channel) body.channel = channel;
  if (contactCorrection) body.contactCorrection = contactCorrection;
  const res = await fetch(apiUrl('/api/corporate/auth/onboarding/recover/request'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Não foi possível enviar o código.'));
  }
  return res.json() as Promise<CorporateOnboardingCnpjRequestResult>;
}

export async function verifyCorporateManagerOnboardingCnpjRecovery(
  cnpj: string,
  code: string,
): Promise<CorporateOnboardingCnpjVerifyResult> {
  const res = await fetch(apiUrl('/api/corporate/auth/onboarding/recover/verify'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cnpj, code }),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Código inválido ou expirado.'));
  }
  return res.json() as Promise<CorporateOnboardingCnpjVerifyResult>;
}

export async function fetchCorporateManagerOnboardingPreview(
  token: string,
): Promise<CorporateManagerOnboardingPreview> {
  const res = await fetch(apiUrl(`/api/corporate/auth/onboarding/${encodeURIComponent(token)}/preview`));
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Convite inválido ou expirado.'));
  }
  return res.json() as Promise<CorporateManagerOnboardingPreview>;
}

export type CorporateOnboardingCompleteResult = CorporateLoginResult & { message: string };

export class CorporateOnboardingCompleteError extends Error {
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'CorporateOnboardingCompleteError';
    this.code = code;
  }
}

export function isCorporateOnboardingReuseConfirmError(err: unknown): boolean {
  if (!(err instanceof CorporateOnboardingCompleteError)) return false;
  return (
    err.code === CORPORATE_ONBOARDING_EMAIL_EXISTS_CODE ||
    err.code === CORPORATE_ONBOARDING_PHONE_EXISTS_CODE ||
    err.code === CORPORATE_ONBOARDING_CPF_EXISTS_CODE
  );
}

export async function completeCorporateManagerOnboarding(
  token: string,
  body: {
    name: string;
    email: string;
    cpf: string;
    mobilePhone: string;
    password: string;
    confirmUpdateExisting?: boolean;
  },
): Promise<CorporateOnboardingCompleteResult> {
  const res = await fetch(
    apiUrl(`/api/corporate/auth/onboarding/${encodeURIComponent(token)}/complete`),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok) {
    const payload = await parseApiErrorPayload(res, 'Não foi possível concluir o cadastro.');
    throw new CorporateOnboardingCompleteError(payload.message, payload.code);
  }
  return res.json() as Promise<CorporateOnboardingCompleteResult>;
}

export type CorporateOnboardingLegalTerms = {
  id: string;
  slug: string;
  title: string;
  contentHtml: string;
  version: number;
  publishedAt: string;
  effectiveAt: string | null;
};

export type CorporateTermsAcceptanceStatus = {
  slug: string;
  required: boolean;
  accepted: boolean;
  currentVersion: number | null;
  acceptedVersion: number | null;
  documentId: string | null;
};

export async function fetchCorporateOnboardingRenderedLegalTerms(): Promise<CorporateOnboardingLegalTerms> {
  const token = getCorporateToken();
  if (!token) throw new Error('Sessão necessária para carregar o contrato.');
  const res = await fetch(apiUrl('/api/corporate/legal-terms/onboarding/render'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Não foi possível carregar o contrato.'));
  }
  return res.json() as Promise<CorporateOnboardingLegalTerms>;
}

export type CorporateOnboardingTermsAcceptPayload = {
  signedName: string;
  signedDocument: string;
  signatureImageBase64?: string | null;
};

export async function fetchCorporateOnboardingTermsAcceptance(): Promise<CorporateTermsAcceptanceStatus> {
  const token = getCorporateToken();
  if (!token) throw new Error('Sessão necessária.');
  const res = await fetch(apiUrl('/api/corporate/legal-terms/onboarding/acceptance'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Não foi possível verificar a assinatura.'));
  }
  return res.json() as Promise<CorporateTermsAcceptanceStatus>;
}

export async function acceptCorporateOnboardingTerms(
  payload: CorporateOnboardingTermsAcceptPayload,
): Promise<CorporateTermsAcceptanceStatus> {
  const token = getCorporateToken();
  if (!token) throw new Error('Sessão necessária.');
  const res = await fetch(apiUrl('/api/corporate/legal-terms/onboarding/accept'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Não foi possível registrar a assinatura.'));
  }
  return res.json() as Promise<CorporateTermsAcceptanceStatus>;
}

export async function corporateSignup(body: {
  legalName: string;
  tradeName?: string;
  cnpj: string;
  companyEmail: string;
  phone?: string;
  managerName: string;
  managerEmail: string;
  managerCpf: string;
  managerPhone: string;
  password: string;
}): Promise<{ ok: boolean; message: string; company: { id: string } }> {
  const res = await fetch(apiUrl('/api/corporate/auth/signup'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(await parseApiError(res, 'Não foi possível cadastrar a empresa.'));
  }

  return res.json() as Promise<{ ok: boolean; message: string; company: { id: string } }>;
}

export async function corporateMe(): Promise<CorporateMeResult> {
  const token = getCorporateToken();
  if (!token) throw new Error('Sessão expirada.');

  const res = await fetch(apiUrl('/api/corporate/auth/me'), {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    clearCorporateSession();
    throw new Error(await parseApiError(res, 'Sessão expirada.'));
  }

  return res.json() as Promise<CorporateMeResult>;
}
