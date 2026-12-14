import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { PasswordInput } from '../components/PasswordInput';
import { MOVLY_DISPLAY_NAME } from '../brand/displayName';
import { apiHealth } from '../api/client';
import {
  completeCorporateManagerOnboarding,
  fetchCorporateManagerOnboardingPreview,
  getCorporateToken,
  isCorporateOnboardingReuseConfirmError,
  setCorporateSession,
} from '../api/auth';
import { CorporateOnboardingTermsStep } from './onboarding/CorporateOnboardingTermsStep';
import { formatCpfInput, formatPhoneInput } from '../utils/personInput';
import {
  isValidCpf,
  isValidEmail,
  isValidPhone,
  passwordStrength,
} from '../utils/signupValidation';
import { CorporateOnboardingCnpjRecovery } from './onboarding/CorporateOnboardingCnpjRecovery';
import './LoginPage.css';
import './SignupPage.css';
import './CorporateOnboarding.css';

function OnboardingBrandAside({
  hasInvite,
  step,
}: {
  hasInvite: boolean;
  step: 1 | 2 | 3;
}) {
  return (
    <aside className="corp-auth-brand su-brand movly-grain">
      <BrandLogo height={40} variant="lime" className="su-brand-logo" />

      <div className="su-brand-copy">
        <h2 className="su-brand-title">
          {hasInvite ? 'Falta pouco para o seu portal.' : 'Recupere seu convite.'}
        </h2>
        <p className="su-brand-text">
          {hasInvite
            ? `A ${MOVLY_DISPLAY_NAME} já preparou o cadastro da sua empresa. Defina seus dados de gestor do RH e comece a administrar colaboradores e faturas.`
            : `Informe o CNPJ da empresa pré-cadastrada para receber um novo código e continuar o primeiro acesso.`}
        </p>
      </div>

      {hasInvite ? (
        <ol className="su-journey corp-onb-journey" aria-label="Próximos passos">
          <li className={step > 1 ? 'is-done' : 'is-current'}>
            <strong>Convite validado</strong>
            <span>Empresa reconhecida no link.</span>
          </li>
          <li className={step === 1 ? 'is-current' : step > 1 ? 'is-done' : undefined}>
            <strong>Seus dados de acesso</strong>
            <span>Nome, CPF, e-mail e senha.</span>
          </li>
          <li className={step === 2 ? 'is-current' : step > 2 ? 'is-done' : undefined}>
            <strong>Contrato B2B</strong>
            <span>Leitura e assinatura eletrônica.</span>
          </li>
          <li className={step === 3 ? 'is-current' : undefined}>
            <strong>Conclusão</strong>
            <span>Análise Movly e acesso ao portal.</span>
          </li>
        </ol>
      ) : (
        <ol className="su-journey corp-onb-journey" aria-label="Como recuperar">
          <li className="is-current">
            <strong>CNPJ da empresa</strong>
            <span>Busca o convite pendente.</span>
          </li>
          <li>
            <strong>Código de verificação</strong>
            <span>Envio por e-mail ou SMS.</span>
          </li>
          <li>
            <strong>Concluir cadastro</strong>
            <span>Mesmo fluxo do link original.</span>
          </li>
        </ol>
      )}

      <p className="su-brand-foot">Portal corporativo · {MOVLY_DISPLAY_NAME}</p>
    </aside>
  );
}

function OnboardingMainTop() {
  return (
    <div className="su-top">
      <BrandLogo height={26} variant="purple" />
      <p className="su-top-link">
        Já tem acesso? <Link to="/login">Entrar</Link>
      </p>
    </div>
  );
}

function CompanyInviteCard({
  companyName,
  legalName,
  cnpjMasked,
}: {
  companyName: string;
  legalName: string;
  cnpjMasked: string | null;
}) {
  return (
    <div className="corp-onb-company-card">
      <p className="corp-onb-company-kicker">Empresa vinculada</p>
      <h2 className="corp-onb-company-name">{companyName}</h2>
      <dl className="corp-onb-company-meta">
        {legalName !== companyName ? (
          <div>
            <dt>Razão social</dt>
            <dd>{legalName}</dd>
          </div>
        ) : null}
        {cnpjMasked ? (
          <div>
            <dt>CNPJ</dt>
            <dd>{cnpjMasked}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

export function CorporateManagerOnboardingPage() {
  const { token } = useParams<{ token?: string }>();
  const [previewLoading, setPreviewLoading] = useState(Boolean(token));
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    companyName: string;
    legalName: string;
    cnpjMasked: string | null;
    suggestedEmail: string | null;
  } | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(getCorporateToken() ? 2 : 1);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    void apiHealth().then(setApiOnline);
  }, []);

  useEffect(() => {
    if (!token) {
      setPreviewLoading(false);
      setPreviewError(null);
      setPreview(null);
      return;
    }
    setPreviewLoading(true);
    setPreviewError(null);
    void fetchCorporateManagerOnboardingPreview(token)
      .then((data) => {
        setPreview({
          companyName: data.companyName,
          legalName: data.legalName,
          cnpjMasked: data.cnpjMasked,
          suggestedEmail: data.suggestedEmail,
        });
        if (data.suggestedEmail) {
          setEmail((prev) => (prev.trim() ? prev : data.suggestedEmail ?? ''));
        }
      })
      .catch((err) => {
        setPreviewError(err instanceof Error ? err.message : 'Convite inválido.');
        setPreview(null);
      })
      .finally(() => setPreviewLoading(false));
  }, [token]);

  const completeManagerStep = async (confirmUpdateExisting: boolean) => {
    if (!token || !preview) return;

    setBusy(true);
    setFormError(null);
    try {
      const result = await completeCorporateManagerOnboarding(token, {
        name: name.trim(),
        email: email.trim(),
        cpf,
        mobilePhone: phone,
        password,
        confirmUpdateExisting,
      });
      setCorporateSession(result.accessToken, result.user, result.company);
      setDoneMessage(result.message);
      setStep(2);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const duplicatePerson =
        isCorporateOnboardingReuseConfirmError(err) || /já cadastrado/i.test(message);
      if (!confirmUpdateExisting && duplicatePerson) {
        await completeManagerStep(true);
        return;
      }
      setFormError(message || 'Não foi possível concluir o cadastro.');
    } finally {
      setBusy(false);
    }
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!token || !preview) return;
    setFormError(null);

    if (name.trim().split(/\s+/).length < 2) {
      setFormError('Informe nome e sobrenome.');
      return;
    }
    if (!isValidEmail(email)) {
      setFormError('Informe um e-mail válido.');
      return;
    }
    if (!isValidCpf(cpf)) {
      setFormError('CPF inválido.');
      return;
    }
    if (!isValidPhone(phone)) {
      setFormError('Informe um celular válido com DDD.');
      return;
    }
    if (password.length < 8) {
      setFormError('Use uma senha com pelo menos 8 caracteres.');
      return;
    }
    if (password !== passwordConfirm) {
      setFormError('As senhas não conferem.');
      return;
    }
    if (passwordStrength(password).score < 1) {
      setFormError('Use uma senha mais forte (letras e números).');
      return;
    }

    void completeManagerStep(false);
  };

  let mainContent: ReactNode = null;

  if (!token) {
    mainContent = (
      <>
        <OnboardingMainTop />
        <CorporateOnboardingCnpjRecovery />
      </>
    );
  } else if (previewLoading) {
    mainContent = (
      <>
        <OnboardingMainTop />
        <p className="login-loading-text">Validando convite…</p>
      </>
    );
  } else if (previewError) {
    mainContent = (
      <>
        <OnboardingMainTop />
        <h1 className="su-title">Convite indisponível</h1>
        <p className="login-form-error">{previewError}</p>
        <div className="login-access-options" style={{ marginTop: 16 }}>
          <Link to="/onboarding" className="login-access-option login-access-option--accent">
            <span className="login-access-option__copy">
              <span className="login-access-option__title">Recuperar pelo CNPJ</span>
              <span className="login-access-option__hint">Se o link expirou</span>
            </span>
            <span className="login-access-option__chevron" aria-hidden="true">
              ›
            </span>
          </Link>
        </div>
        <Link to="/login" className="btn btn-primary login-submit">
          Ir para o login
        </Link>
      </>
    );
  } else if (preview && step === 2 && getCorporateToken()) {
    mainContent = (
      <>
        <OnboardingMainTop />
        <CorporateOnboardingTermsStep
          onContinue={() => {
            setStep(3);
          }}
        />
      </>
    );
  } else if (preview && step === 3) {
    mainContent = (
      <>
        <OnboardingMainTop />
        <section className="su-success" aria-live="polite">
          <span className="su-success-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <h1 className="su-title">Onboarding concluído</h1>
          <p className="su-lead">
            {doneMessage ??
              'Assinatura registrada. Sua empresa está em análise pela equipe Movly; após a aprovação você poderá acessar o portal.'}
          </p>
          <Link to="/login" className="btn btn-primary login-submit">
            Ir para o login
          </Link>
        </section>
      </>
    );
  } else if (preview && step === 1) {
    mainContent = (
      <>
        <OnboardingMainTop />
        <h1 className="su-title">Seu acesso ao portal</h1>
        <p className="su-lead">
          Você será o gestor do RH desta empresa no portal Movly — colaboradores, benefício e faturas.
        </p>

        <CompanyInviteCard
          companyName={preview.companyName}
          legalName={preview.legalName}
          cnpjMasked={preview.cnpjMasked}
        />

        <section className="su-section corp-onb-form-section">
          <h2 className="su-section-title">
            Dados do gestor
            <span className="su-section-meta">Login no portal</span>
          </h2>

          <form className="su-form" onSubmit={(ev) => void submit(ev)}>
            <div className="su-grid">
              <label className="su-field su-span-2">
                <span>Nome completo</span>
                <input
                  value={name}
                  onChange={(ev) => setName(ev.target.value)}
                  autoComplete="name"
                  required
                  disabled={busy}
                />
              </label>
              <label className="su-field">
                <span>CPF</span>
                <input
                  value={cpf}
                  onChange={(ev) => setCpf(formatCpfInput(ev.target.value))}
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  required
                  disabled={busy}
                />
              </label>
              <label className="su-field">
                <span>Celular</span>
                <input
                  value={phone}
                  onChange={(ev) => setPhone(formatPhoneInput(ev.target.value))}
                  inputMode="tel"
                  placeholder="(00) 00000-0000"
                  required
                  disabled={busy}
                />
              </label>
              <label className="su-field su-span-2">
                <span>E-mail de acesso</span>
                <input
                  type="email"
                  value={email}
                  onChange={(ev) => setEmail(ev.target.value)}
                  autoComplete="email"
                  placeholder="nome@empresa.com.br"
                  required
                  disabled={busy}
                />
              </label>
              <label className="su-field su-span-2">
                <span>Senha</span>
                <PasswordInput
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                  disabled={busy}
                />
              </label>
              <label className="su-field su-span-2">
                <span>Confirmar senha</span>
                <PasswordInput
                  value={passwordConfirm}
                  onChange={setPasswordConfirm}
                  autoComplete="new-password"
                  disabled={busy}
                />
              </label>
            </div>

            {formError ? <p className="login-form-error">{formError}</p> : null}
            {apiOnline === false ? (
              <p className="login-form-error">API indisponível. Tente novamente em instantes.</p>
            ) : null}

            <button type="submit" className="btn btn-primary login-submit" disabled={busy}>
              {busy ? 'Salvando…' : 'Continuar para o contrato'}
            </button>
          </form>
        </section>
      </>
    );
  }

  return (
    <div className="login-shell corp-auth su-shell corp-onb-shell">
      <OnboardingBrandAside hasInvite={Boolean(token)} step={step} />
      <main className="su-main corp-onb-main">
        <div className="su-card">{mainContent}</div>
      </main>
    </div>
  );
}