import { useMemo, useState, type FormEvent } from 'react';
import {
  addCompanyPaymentMethod,
  type PublicInvoiceCheckoutPayerDefaults,
  type SaveCompanyPaymentMethodBody,
} from '../api/client';
import {
  formatCardNumber,
  formatExpiryInput,
  hasPayerDefaults,
  parseExpiry,
} from '../utils/creditCardForm';

type Props = {
  payerDefaults: PublicInvoiceCheckoutPayerDefaults | null;
  onSuccess: () => void;
  onCancel?: () => void;
};

export function CorporateSaveCardForm({ payerDefaults, onSuccess, onCancel }: Props) {
  const billingFromCompany = useMemo(() => hasPayerDefaults(payerDefaults), [payerDefaults]);

  const [holderName, setHolderName] = useState(payerDefaults?.name ?? '');
  const [holderCpfCnpj, setHolderCpfCnpj] = useState(payerDefaults?.cpfCnpj ?? '');
  const [holderEmail, setHolderEmail] = useState(payerDefaults?.email ?? '');
  const [holderPhone, setHolderPhone] = useState(payerDefaults?.phone ?? '');
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [ccv, setCcv] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildBody = (): SaveCompanyPaymentMethodBody | null => {
    const parsed = parseExpiry(expiry);
    if (!parsed) return null;
    return {
      holderName: holderName.trim(),
      number: number.replace(/\D/g, ''),
      expiryMonth: parsed.month,
      expiryYear: parsed.year,
      ccv,
      ...(billingFromCompany
        ? {}
        : {
            holderEmail: holderEmail.trim(),
            holderCpfCnpj: holderCpfCnpj.trim(),
            holderPhone: holderPhone.trim(),
          }),
    };
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const body = buildBody();
    if (!body) {
      setError('Informe a validade no formato MM/AA.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await addCompanyPaymentMethod(body);
      onSuccess();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível salvar o cartão.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="corp-payment-card-form" onSubmit={(e) => void submit(e)}>
      {billingFromCompany && payerDefaults ? (
        <p className="corp-payment-card-form__billing">
          Cobrança vinculada a <strong>{payerDefaults.name}</strong> (CNPJ do cadastro).
        </p>
      ) : null}

      <label className="corp-payment-field">
        <span>Nome no cartão</span>
        <input
          autoComplete="cc-name"
          value={holderName}
          onChange={(e) => setHolderName(e.target.value)}
          required
          disabled={busy}
        />
      </label>

      <label className="corp-payment-field">
        <span>Número</span>
        <input
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="0000 0000 0000 0000"
          value={number}
          onChange={(e) => setNumber(formatCardNumber(e.target.value))}
          required
          disabled={busy}
        />
      </label>

      <div className="corp-payment-card-form__row">
        <label className="corp-payment-field">
          <span>Validade</span>
          <input
            inputMode="numeric"
            autoComplete="cc-exp"
            placeholder="MM/AA"
            maxLength={5}
            value={expiry}
            onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
            required
            disabled={busy}
          />
        </label>
        <label className="corp-payment-field">
          <span>CVV</span>
          <input
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder="123"
            maxLength={4}
            value={ccv}
            onChange={(e) => setCcv(e.target.value.replace(/\D/g, '').slice(0, 4))}
            required
            disabled={busy}
          />
        </label>
      </div>

      {!billingFromCompany ? (
        <>
          <label className="corp-payment-field">
            <span>CPF ou CNPJ do titular</span>
            <input
              value={holderCpfCnpj}
              onChange={(e) => setHolderCpfCnpj(e.target.value)}
              required
              disabled={busy}
            />
          </label>
          <div className="corp-payment-card-form__row">
            <label className="corp-payment-field">
              <span>E-mail</span>
              <input
                type="email"
                value={holderEmail}
                onChange={(e) => setHolderEmail(e.target.value)}
                required
                disabled={busy}
              />
            </label>
            <label className="corp-payment-field">
              <span>Celular</span>
              <input
                inputMode="tel"
                value={holderPhone}
                onChange={(e) => setHolderPhone(e.target.value)}
                required
                disabled={busy}
              />
            </label>
          </div>
        </>
      ) : null}

      {error ? (
        <p className="page-error corp-payment-card-form__error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="corp-payment-card-form__actions">
        {onCancel ? (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onCancel}>
            Cancelar
          </button>
        ) : null}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Salvando…' : 'Salvar cartão como padrão'}
        </button>
      </div>
    </form>
  );
}