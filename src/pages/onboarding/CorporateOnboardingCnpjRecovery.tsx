import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  requestCorporateManagerOnboardingCnpjRecovery,
  verifyCorporateManagerOnboardingCnpjRecovery,
  type CorporateOnboardingCnpjContactCorrection,
  type CorporateOnboardingRecoveryChannel,
} from '../../api/auth';
import { apiHealth } from '../../api/client';
import { formatCnpjInput, formatPhoneInput } from '../../utils/personInput';
import { isValidCnpj, isValidEmail, isValidPhone } from '../../utils/signupValidation';

type Phase =
  | 'cnpj'
  | 'confirm_contact'
  | 'correct_contact'
  | 'code'
  | 'already_configured'
  | 'cnpj_not_found';

function digitsOnly(value: string, max: number): string {
  return String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, max);
}

export function CorporateOnboardingCnpjRecovery() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('cnpj');
  const [cnpjDisplay, setCnpjDisplay] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [sentHint, setSentHint] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = useState<string | null>(null);
  const [channels, setChannels] = useState<CorporateOnboardingRecoveryChannel[]>(['email']);
  const [deliveryChannel, setDeliveryChannel] =
    useState<CorporateOnboardingRecoveryChannel>('email');
  const [corrName, setCorrName] = useState('');
  const [corrEmail, setCorrEmail] = useState('');
  const [corrPhone, setCorrPhone] = useState('');
  const [notFoundMessage, setNotFoundMessage] = useState<string | null>(null);
  const [alreadyMessage, setAlreadyMessage] = useState<string | null>(null);

  useEffect(() => {
    void apiHealth().then(setApiOnline);
  }, []);

  const cnpjDigits = () => digitsOnly(cnpjDisplay, 14);

  const onSubmitCnpj = async (ev: FormEvent) => {
    ev.preventDefault();
    setFormError(null);
    const cnpj = cnpjDigits();
    if (!isValidCnpj(cnpj)) {
      setFormError('CNPJ inválido. Confira os 14 dígitos.');
      return;
    }
    setBusy(true);
    try {
      const result = await requestCorporateManagerOnboardingCnpjRecovery(cnpj);
      if (result.status === 'cnpj_not_found') {
        setNotFoundMessage(result.message);
        setPhase('cnpj_not_found');
        return;
      }
      if (result.status === 'already_configured') {
        setAlreadyMessage(result.message);
        setPhase('already_configured');
        return;
      }
      if (result.status === 'invite_ready' && result.token?.trim()) {
        navigate(`/onboarding/${encodeURIComponent(result.token.trim())}`, { replace: true });
        return;
      }
      if (result.status === 'confirm_contact') {
        setCompanyName(result.companyName ?? null);
        setMaskedEmail(result.maskedEmail ?? null);
        setMaskedPhone(result.maskedPhone ?? null);
        setChannels(result.channels ?? []);
        setDeliveryChannel(result.channels?.[0] ?? 'email');
        setPhase('confirm_contact');
        return;
      }
      if (result.status === 'check_email' || result.status === 'check_sms') {
        setSentHint(result.message);
        setPhase('code');
        return;
      }
      setFormError(result.message);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Não foi possível verificar o CNPJ.');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async (channel: CorporateOnboardingRecoveryChannel, correction?: CorporateOnboardingCnpjContactCorrection | null) => {
    const cnpj = cnpjDigits();
    setFormError(null);
    setBusy(true);
    try {
      const result = await requestCorporateManagerOnboardingCnpjRecovery(
        cnpj,
        channel,
        correction ?? undefined,
      );
      if (result.status === 'already_configured') {
        setAlreadyMessage(result.message);
        setPhase('already_configured');
        return;
      }
      if (result.status === 'invite_ready' && result.token?.trim()) {
        navigate(`/onboarding/${encodeURIComponent(result.token.trim())}`, { replace: true });
        return;
      }
      if (result.status === 'confirm_contact') {
        setCompanyName(result.companyName ?? null);
        setMaskedEmail(result.maskedEmail ?? null);
        setMaskedPhone(result.maskedPhone ?? null);
        setChannels(result.channels ?? []);
        setDeliveryChannel(result.channels?.[0] ?? 'email');
        setPhase('confirm_contact');
        return;
      }
      if (result.status === 'check_email' || result.status === 'check_sms') {
        setSentHint(result.message);
        setDeliveryChannel(channel);
        setPhase('code');
        return;
      }
      setFormError(result.message ?? 'Não foi possível enviar o código.');
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Não foi possível enviar o código.');
    } finally {
      setBusy(false);
    }
  };

  const onVerifyCode = async (ev: FormEvent) => {
    ev.preventDefault();
    const cnpj = cnpjDigits();
    const trimmed = code.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setFormError('Informe o código de 6 dígitos.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const result = await verifyCorporateManagerOnboardingCnpjRecovery(cnpj, trimmed);
      if (result.status === 'already_configured') {
        setAlreadyMessage(result.message);
        setPhase('already_configured');
        return;
      }
      navigate(`/onboarding/${encodeURIComponent(result.token)}`, { replace: true });
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Código inválido ou expirado.');
    } finally {
      setBusy(false);
    }
  };

  if (phase === 'cnpj_not_found') {
    return (
      <>
        <h1 className="su-title">CNPJ não encontrado</h1>
        <p className="su-lead">{notFoundMessage}</p>
        <button type="button" className="btn btn-primary login-submit" onClick={() => setPhase('cnpj')}>
          Tentar outro CNPJ
        </button>
      </>
    );
  }

  if (phase === 'already_configured') {
    return (
      <>
        <h1 className="su-title">Acesso já configurado</h1>
        <p className="su-lead">{alreadyMessage}</p>
        <Link to="/login" className="btn btn-primary login-submit">
          Ir para o login
        </Link>
      </>
    );
  }

  return (
    <>
      <h1 className="su-title">
        {phase === 'code'
          ? 'Código de verificação'
          : phase === 'correct_contact'
            ? 'Atualizar contato'
            : phase === 'confirm_contact'
              ? 'Confirmar contato'
              : 'Recuperar convite'}
      </h1>
      <p className="su-lead">
        {phase === 'cnpj'
          ? 'Perdeu o link? Informe o CNPJ da empresa pré-cadastrada pela Movly para continuar.'
          : phase === 'confirm_contact'
            ? 'Confira o contato cadastrado e escolha como receber o código.'
            : phase === 'correct_contact'
              ? 'Atualize e-mail e celular do responsável, depois solicite o código.'
              : 'Digite o código enviado por e-mail ou SMS.'}
      </p>

      {apiOnline === false ? <p className="login-form-error">API indisponível.</p> : null}

      {phase === 'cnpj' ? (
        <form className="login-form" onSubmit={(ev) => void onSubmitCnpj(ev)}>
          <div className="field">
            <label htmlFor="corp-onb-cnpj">CNPJ da empresa</label>
            <input
              id="corp-onb-cnpj"
              value={cnpjDisplay}
              onChange={(ev) => setCnpjDisplay(formatCnpjInput(ev.target.value))}
              placeholder="00.000.000/0000-00"
              inputMode="numeric"
              required
              disabled={busy}
            />
          </div>
          {formError ? <p className="login-form-error">{formError}</p> : null}
          <button type="submit" className="btn btn-primary login-submit" disabled={busy}>
            {busy ? 'Verificando…' : 'Continuar'}
          </button>
        </form>
      ) : null}

      {phase === 'confirm_contact' ? (
        <div className="login-form">
          {companyName ? (
            <p className="login-form-info">
              Empresa: <strong>{companyName}</strong>
            </p>
          ) : null}
          {maskedEmail ? <p className="muted">E-mail: {maskedEmail}</p> : null}
          {maskedPhone ? <p className="muted">Celular: {maskedPhone}</p> : null}
          <div className="login-links" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {channels.includes('email') ? (
              <button
                type="button"
                className="btn btn-primary login-submit"
                disabled={busy}
                onClick={() => void sendCode('email')}
              >
                Enviar código por e-mail
              </button>
            ) : null}
            {channels.includes('sms') ? (
              <button
                type="button"
                className="btn btn-ghost login-submit"
                disabled={busy}
                onClick={() => void sendCode('sms')}
              >
                Enviar por SMS
              </button>
            ) : null}
          </div>
          {channels.length === 0 ? (
            <p className="login-form-error" role="alert">
              Não há e-mail nem celular válidos no cadastro. Atualize o contato do responsável para
              receber o código.
            </p>
          ) : null}
          <button
            type="button"
            className={channels.length === 0 ? 'btn btn-primary login-submit' : 'btn-ghost'}
            style={channels.length === 0 ? undefined : { marginTop: 8 }}
            onClick={() => setPhase('correct_contact')}
          >
            {channels.length === 0 ? 'Atualizar contato e continuar' : 'Contato desatualizado'}
          </button>
        </div>
      ) : null}

      {phase === 'correct_contact' ? (
        <form
          className="login-form"
          onSubmit={(ev) => {
            ev.preventDefault();
            const name = corrName.trim();
            const email = corrEmail.trim();
            const mobilePhone = digitsOnly(corrPhone, 11);
            if (name.length < 2 || !isValidEmail(email) || !isValidPhone(mobilePhone)) {
              setFormError('Preencha nome, e-mail e celular válidos.');
              return;
            }
            void sendCode(deliveryChannel, { name, email, mobilePhone });
          }}
        >
          <div className="field">
            <label htmlFor="corr-name">Nome do responsável</label>
            <input id="corr-name" value={corrName} onChange={(ev) => setCorrName(ev.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="corr-email">E-mail</label>
            <input id="corr-email" type="email" value={corrEmail} onChange={(ev) => setCorrEmail(ev.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="corr-phone">Celular</label>
            <input
              id="corr-phone"
              value={corrPhone}
              onChange={(ev) => setCorrPhone(formatPhoneInput(ev.target.value))}
              inputMode="tel"
              required
            />
          </div>
          {formError ? <p className="login-form-error">{formError}</p> : null}
          <button type="submit" className="btn btn-primary login-submit" disabled={busy}>
            Enviar código
          </button>
        </form>
      ) : null}

      {phase === 'code' ? (
        <form className="login-form" onSubmit={(ev) => void onVerifyCode(ev)}>
          {sentHint ? <p className="login-form-info">{sentHint}</p> : null}
          <div className="field">
            <label htmlFor="corp-onb-code">Código de 6 dígitos</label>
            <input
              id="corp-onb-code"
              value={code}
              onChange={(ev) => setCode(digitsOnly(ev.target.value, 6))}
              inputMode="numeric"
              placeholder="000000"
              required
            />
          </div>
          {formError ? <p className="login-form-error">{formError}</p> : null}
          <button type="submit" className="btn btn-primary login-submit" disabled={busy}>
            {busy ? 'Validando…' : 'Continuar'}
          </button>
        </form>
      ) : null}
    </>
  );
}