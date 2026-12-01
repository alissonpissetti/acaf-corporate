import { useState, type CSSProperties } from 'react';
import {
  payPublicInvoiceCheckoutCreditCard,
  type CompanyPaymentMethodDto,
} from '../api/client';
import { SavedPaymentMethodCard } from '../components/SavedPaymentMethodCard';
import '../components/CorporatePaymentMethodsPanel.css';

type Props = {
  token: string;
  totalLabel: string;
  methods: CompanyPaymentMethodDto[];
  onSuccess: () => void;
};

function SavedCardPick({
  method,
  checked,
  busy,
  name,
  onSelect,
}: {
  method: CompanyPaymentMethodDto;
  checked: boolean;
  busy: boolean;
  name: string;
  onSelect: () => void;
}) {
  return (
    <label
      className={`invoice-checkout-saved-cards__pick${checked ? ' is-selected' : ''}`}
      title={`Pagar com final ${method.lastFourDigits}`}
    >
      <input
        type="radio"
        name={name}
        className="invoice-checkout-saved-cards__radio"
        checked={checked}
        onChange={onSelect}
        disabled={busy}
      />
      <SavedPaymentMethodCard method={method} />
    </label>
  );
}

export function InvoiceCheckoutSavedCards({ token, totalLabel, methods, onSuccess }: Props) {
  const valid = methods.filter((m) => !m.isExpired);
  const initial = valid.find((m) => m.isDefault)?.id ?? valid[0]?.id ?? '';
  const [selectedId, setSelectedId] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (valid.length === 0) return null;

  const stacked = valid.length > 1;
  const selected = valid.find((m) => m.id === selectedId) ?? valid[0];

  const pay = async () => {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await payPublicInvoiceCheckoutCreditCard(token, { savedPaymentMethodId: selectedId });
      onSuccess();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível autorizar o pagamento.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="invoice-checkout-saved-cards">
      <h3 className="invoice-checkout-saved-cards__title">Cartão salvo da empresa</h3>

      {!stacked ? (
        <div className="invoice-checkout-saved-cards__solo" role="presentation">
          <SavedCardPick
            method={selected}
            checked
            busy={busy}
            name="saved-card"
            onSelect={() => setSelectedId(selected.id)}
          />
        </div>
      ) : (
        <>
          <p className="invoice-checkout-saved-cards__stack-hint">
            Toque no cartão de cima ou nos que aparecem atrás para alternar.
          </p>
          <ul
            className="corp-payment-cards-grid invoice-checkout-saved-cards__grid invoice-checkout-saved-cards__grid--stacked"
            style={{ '--stack-count': valid.length } as CSSProperties}
            role="radiogroup"
            aria-label="Cartões salvos"
          >
            {valid.map((m, index) => {
              const checked = selectedId === m.id;
              return (
                <li
                  key={m.id}
                  className={checked ? 'is-front' : undefined}
                  style={{ '--stack-i': index } as CSSProperties}
                >
                  <SavedCardPick
                    method={m}
                    checked={checked}
                    busy={busy}
                    name="saved-card"
                    onSelect={() => setSelectedId(m.id)}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}

      {error ? (
        <p className="invoice-checkout-error" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        className="btn btn-primary invoice-checkout-cta"
        disabled={busy || !selectedId}
        onClick={() => void pay()}
      >
        {busy ? 'Processando…' : `Pagar ${totalLabel} com cartão salvo`}
      </button>
    </div>
  );
}