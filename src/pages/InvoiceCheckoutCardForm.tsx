import { useMemo, useState, type FormEvent } from 'react';
import { payPublicInvoiceCheckoutCreditCard, type PublicInvoiceCheckoutPayerDefaults } from '../api/client';
import {
  formatCardNumber,
  formatExpiryInput,
  hasPayerDefaults,
  parseExpiry,
} from '../utils/creditCardForm';

type Props = {
  token: string;
  totalLabel: string;
  payerDefaults: PublicInvoiceCheckoutPayerDefaults | null;
  /** Usuário escolheu cadastrar um cartão novo (já existem tokenizados na empresa). */
  registrationMode?: boolean;
  onSuccess: () => void;
};

function CardGlyph() {
  return (
    <svg
      className="invoice-checkout-card-form-icon"
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="5" width="20" height="14" rx="2.5" />
      <path d="M2 10h20" />
    </svg>
  );
}

export function InvoiceCheckoutCardForm({
  token,
  totalLabel,
  payerDefaults,
  registrationMode = false,
  onSuccess,
}: Props) {
  const billingFromCompany = useMemo(() => hasPayerDefaults(payerDefaults), [payerDefaults]);

  const [holderName, setHolderName] = useState(payerDefaults?.name ?? '');
  const [holderCpfCnpj, setHolderCpfCnpj] = useState(payerDefaults?.cpfCnpj ?? '');
  const [holderEmail, setHolderEmail] = useState(payerDefaults?.email ?? '');
  const [holderPhone, setHolderPhone] = useState(payerDefaults?.phone ?? '');
  const [number, setNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [ccv, setCvv] = useState('');
  const [saveCard, setSaveCard] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseExpiry(expiry);
    if (!parsed) {
      setError('Informe a validade no formato MM/AA.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await payPublicInvoiceCheckoutCreditCard(token, {
        holderName: holderName.trim(),
        number: number.replace(/\D/g, ''),
        expiryMonth: parsed.month,
        expiryYear: parsed.year,
        ccv,
        saveCard,
        ...(billingFromCompany
          ? {}
          : {
              holderEmail: holderEmail.trim(),
              holderCpfCnpj: holderCpfCnpj.trim(),
              holderPhone: holderPhone.trim(),
            }),
      });
      onSuccess();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível autorizar o pagamento.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="invoice-checkout-card-form" onSubmit={(e) => void submit(e)}>
      <div className="invoice-checkout-card-form-panel">
        <div className="invoice-checkout-card-form-head">
          <CardGlyph />
          <div>
            <p className="invoice-checkout-card-form-title">
              {registrationMode ? 'Cadastrar novo cartão' : 'Pagar com cartão'}
            </p>
            <p className="invoice-checkout-card-form-lead">
              {registrationMode
                ? 'Informe o cartão para tokenizar com segurança e quitar esta fatura. Você poderá reutilizá-lo nas próximas cobranças.'
                : billingFromCompany
                  ? 'Só o cartão — cobrança e titular vêm do cadastro da empresa.'
                  : 'Preencha o cartão e os dados do titular para autorizar o pagamento.'}
            </p>
          </div>
        </div>

        {billingFromCompany && payerDefaults ? (
          <p className="invoice-checkout-card-form-billing">
            <span className="invoice-checkout-card-form-billing-label">Cobrança em</span>
            <strong>{payerDefaults.name}</strong>
          </p>
        ) : null}

        <fieldset className="invoice-checkout-card-form-group" disabled={busy}>
          <legend className="invoice-checkout-card-form-legend">Cartão</legend>

          <label className="invoice-checkout-field">
            <span>Nome no cartão</span>
            <input
              className="invoice-checkout-input"
              autoComplete="cc-name"
              placeholder="Como aparece no cartão"
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              required
            />
          </label>

          <label className="invoice-checkout-field">
            <span>Número</span>
            <input
              className="invoice-checkout-input invoice-checkout-input--card"
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="0000 0000 0000 0000"
              value={number}
              onChange={(e) => setNumber(formatCardNumber(e.target.value))}
              required
            />
          </label>

          <div className="invoice-checkout-card-form-row">
            <label className="invoice-checkout-field">
              <span>Validade</span>
              <input
                className="invoice-checkout-input"
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM/AA"
                maxLength={5}
                value={expiry}
                onChange={(e) => setExpiry(formatExpiryInput(e.target.value))}
                required
              />
            </label>

            <label className="invoice-checkout-field invoice-checkout-field--cvv">
              <span>CVV</span>
              <input
                className="invoice-checkout-input"
                inputMode="numeric"
                autoComplete="cc-csc"
                placeholder="123"
                maxLength={4}
                value={ccv}
                onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                required
              />
            </label>
          </div>
        </fieldset>

        {!billingFromCompany ? (
          <fieldset className="invoice-checkout-card-form-group" disabled={busy}>
            <legend className="invoice-checkout-card-form-legend">Titular da cobrança</legend>

            <label className="invoice-checkout-field">
              <span>CPF ou CNPJ</span>
              <input
                className="invoice-checkout-input"
                placeholder="Documento do titular"
                value={holderCpfCnpj}
                onChange={(e) => setHolderCpfCnpj(e.target.value)}
                required
              />
            </label>

            <div className="invoice-checkout-card-form-row invoice-checkout-card-form-row--holder">
              <label className="invoice-checkout-field">
                <span>E-mail</span>
                <input
                  className="invoice-checkout-input"
                  type="email"
                  autoComplete="email"
                  placeholder="nome@empresa.com"
                  value={holderEmail}
                  onChange={(e) => setHolderEmail(e.target.value)}
                  required
                />
              </label>

              <label className="invoice-checkout-field">
                <span>Celular</span>
                <input
                  className="invoice-checkout-input"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="(11) 99999-9999"
                  value={holderPhone}
                  onChange={(e) => setHolderPhone(e.target.value)}
                  required
                />
              </label>
            </div>
          </fieldset>
        ) : null}

        <label className="invoice-checkout-card-form-save">
          <input
            type="checkbox"
            checked={saveCard}
            onChange={(e) => setSaveCard(e.target.checked)}
            disabled={busy}
          />
          <span>Salvar este cartão como padrão para as próximas faturas</span>
        </label>

        {error ? (
          <p className="invoice-checkout-error invoice-checkout-card-form-error" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="btn btn-primary invoice-checkout-cta invoice-checkout-card-form-submit" disabled={busy}>
          {busy
            ? 'Processando…'
            : registrationMode
              ? `Cadastrar e pagar ${totalLabel}`
              : `Pagar ${totalLabel}`}
        </button>
      </div>
    </form>
  );
}