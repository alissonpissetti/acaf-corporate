import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  formatBrl,
  getPublicInvoiceCheckout,
  selectPublicInvoiceCheckoutBillingType,
  type CorporateCheckoutBillingType,
  type PublicInvoiceCheckoutDto,
} from '../api/client';
import { BrandLogo } from '../components/BrandLogo';
import { InvoiceCheckoutCardForm } from './InvoiceCheckoutCardForm';
import { InvoiceCheckoutSavedCards } from './InvoiceCheckoutSavedCards';
import { InvoiceCheckoutUsageSection } from './InvoiceCheckoutUsageSection';
import './InvoiceCheckoutPage.css';

const POLL_MS = 12_000;
const DEFAULT_PAYMENT_METHOD: CorporateCheckoutBillingType = 'PIX';

const PAYMENT_METHODS: Array<{
  id: CorporateCheckoutBillingType;
  label: string;
  hint: string;
}> = [
  { id: 'CREDIT_CARD', label: 'Cartão', hint: 'Crédito à vista' },
  { id: 'PIX', label: 'PIX', hint: 'QR na hora' },
  { id: 'BOLETO', label: 'Boleto', hint: 'Vencimento em 7 dias' },
];

function PaymentMethodIcon({ method }: { method: CorporateCheckoutBillingType }) {
  const common = {
    width: 28,
    height: 28,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  if (method === 'CREDIT_CARD') {
    return (
      <svg {...common}>
        <rect x="2" y="5" width="20" height="14" rx="2.5" />
        <path d="M2 10h20" />
        <path d="M6 15h4" />
      </svg>
    );
  }

  if (method === 'PIX') {
    return (
      <svg {...common}>
        <path d="M8.5 7.5 4 12l4.5 4.5" />
        <path d="M15.5 7.5 20 12l-4.5 4.5" />
        <path d="M14 6 10 18" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M4 7h16v10H4z" />
      <path d="M7 10v4M10 10v4M13 10v3M16 10v4M19 10v2" />
    </svg>
  );
}

export function InvoiceCheckoutPage() {
  const { token = '' } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicInvoiceCheckoutDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pixCopied, setPixCopied] = useState(false);
  const [boletoCopied, setBoletoCopied] = useState(false);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [newCardFlow, setNewCardFlow] = useState(false);
  const defaultMethodAppliedRef = useRef(false);

  const load = useCallback(async () => {
    if (!token) {
      setError('Link inválido.');
      setLoading(false);
      return;
    }
    try {
      const row = await getPublicInvoiceCheckout(token);
      setData(row);
      setError(null);
    } catch (e) {
      setData(null);
      setError(e instanceof Error ? e.message : 'Não foi possível carregar esta fatura.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!data || data.status === 'paid') return;
    const id = window.setInterval(() => {
      void load();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [data, load]);

  const choosePaymentMethod = useCallback(
    async (billingType: CorporateCheckoutBillingType) => {
      if (!token) return;
      setPaymentBusy(true);
      setPaymentError(null);
      try {
        const row = await selectPublicInvoiceCheckoutBillingType(token, billingType);
        setData(row);
      } catch (e) {
        setPaymentError(e instanceof Error ? e.message : 'Não foi possível gerar a cobrança.');
      } finally {
        setPaymentBusy(false);
      }
    },
    [token],
  );

  const activeBillingType =
    data?.payment.selectedBillingType ??
    (data?.payment.gatewayConfigured && data.status !== 'paid' ? DEFAULT_PAYMENT_METHOD : null);

  const savedCardsValid =
    data?.savedPaymentMethods?.filter((m) => !m.isExpired) ?? [];
  const hasSavedCards = savedCardsValid.length > 0;

  useEffect(() => {
    setNewCardFlow(false);
  }, [activeBillingType]);

  useEffect(() => {
    if (loading || !data || data.status === 'paid') return;
    if (!data.payment.gatewayConfigured) return;
    if (data.payment.selectedBillingType) return;
    if (defaultMethodAppliedRef.current || paymentBusy) return;
    defaultMethodAppliedRef.current = true;
    void choosePaymentMethod(DEFAULT_PAYMENT_METHOD);
  }, [loading, data, paymentBusy, choosePaymentMethod]);

  const copyBoletoLine = async () => {
    const line = data?.payment.boletoIdentificationField?.trim();
    if (!line) return;
    try {
      await navigator.clipboard.writeText(line);
      setBoletoCopied(true);
      window.setTimeout(() => setBoletoCopied(false), 2500);
    } catch {
      /* ignore */
    }
  };

  const copyPix = async () => {
    const payload = data?.payment.pixCopyPaste?.trim();
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setPixCopied(true);
      window.setTimeout(() => setPixCopied(false), 2500);
    } catch {
      /* ignore */
    }
  };

  const isPaid = data?.status === 'paid';

  return (
    <div className="invoice-checkout-page">
      <div className="invoice-checkout-page__backdrop" aria-hidden />

      <header className="invoice-checkout-topbar">
        <BrandLogo variant="purple" height={32} />
        <span className="invoice-checkout-topbar__tag">Pagamento corporativo</span>
      </header>

      <main className="invoice-checkout-main">
        {loading ? (
          <div className="invoice-checkout-card invoice-checkout-card--loading">
            <p className="invoice-checkout-loading">Carregando fatura…</p>
          </div>
        ) : null}

        {error ? (
          <div className="invoice-checkout-card invoice-checkout-card--error">
            <p className="invoice-checkout-error" role="alert">
              {error}
            </p>
            <Link className="invoice-checkout-footer-link" to="/login">
              Voltar ao portal
            </Link>
          </div>
        ) : null}

        {data ? (
          <div className={`invoice-checkout-card${isPaid ? ' invoice-checkout-card--paid' : ''}`}>
            <div className="invoice-checkout-card__hero">
              <div className="invoice-checkout-card__hero-copy">
                <p className="invoice-checkout-eyebrow">Fatura do benefício</p>
                <h1 className="invoice-checkout-title">{data.monthLabel}</h1>
                <p className="invoice-checkout-company">{data.companyName}</p>
              </div>
              <div className="invoice-checkout-amount" aria-label="Valor total">
                <span className="invoice-checkout-amount__label">Total a pagar</span>
                <strong className="invoice-checkout-amount__value">{formatBrl(data.totalAmount)}</strong>
                <span
                  className={`invoice-checkout-status badge ${
                    isPaid ? 'badge-success' : 'badge-muted'
                  }`}
                >
                  {isPaid ? 'Paga' : 'Em aberto'}
                </span>
              </div>
            </div>

            <div className="invoice-checkout-body">
              <InvoiceCheckoutUsageSection
                checkoutToken={token}
                data={{
                  activeEmployees: data.activeEmployees,
                  unitAmount: data.unitAmount,
                  totalAmount: data.totalAmount,
                  usage: data.usage,
                  monthKey: data.monthKey,
                  monthLabel: data.monthLabel,
                }}
              />

              <section className="invoice-checkout-payment" aria-label="Forma de pagamento">
                {isPaid ? (
                  <div className="invoice-checkout-paid">
                    <h2 className="invoice-checkout-section-title">Pagamento confirmado</h2>
                    <p>
                      Obrigado! Esta fatura foi quitada
                      {data.paidAt
                        ? ` em ${new Date(data.paidAt).toLocaleString('pt-BR')}`
                        : '.'}
                    </p>
                    {data.payment.transactionReceiptUrl || data.payment.invoiceUrl ? (
                      <p className="invoice-checkout-paid-receipt">
                        <a
                          className="btn btn-primary"
                          href={data.payment.transactionReceiptUrl ?? data.payment.invoiceUrl ?? '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Comprovante Asaas
                        </a>
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <h2 className="invoice-checkout-section-title">Forma de pagamento</h2>
                    <p className="invoice-checkout-payment-lead">
                      Escolha abaixo como deseja pagar. Você conclui tudo nesta página, de forma
                      segura.
                    </p>

                    {!data.payment.gatewayConfigured ? (
                      <p className="invoice-checkout-muted">
                        Pagamento online temporariamente indisponível. Entre em contato com o time
                        Movly para quitar esta fatura.
                      </p>
                    ) : (
                      <>
                        <div
                          className="invoice-checkout-methods"
                          role="group"
                          aria-label="Meios de pagamento"
                        >
                          {PAYMENT_METHODS.map((method) => {
                            const selected = activeBillingType === method.id;
                            return (
                              <button
                                key={method.id}
                                type="button"
                                className={`invoice-checkout-method${selected ? ' is-selected' : ''}`}
                                disabled={paymentBusy}
                                aria-pressed={selected}
                                onClick={() => void choosePaymentMethod(method.id)}
                              >
                                <span className="invoice-checkout-method__icon">
                                  <PaymentMethodIcon method={method.id} />
                                </span>
                                <span className="invoice-checkout-method__label">{method.label}</span>
                                <span className="invoice-checkout-method__hint">{method.hint}</span>
                              </button>
                            );
                          })}
                        </div>

                        {paymentError ? (
                          <p className="invoice-checkout-error" role="alert">
                            {paymentError}
                          </p>
                        ) : null}
                        {paymentBusy ? (
                          <p className="invoice-checkout-muted">Gerando cobrança no Asaas…</p>
                        ) : null}

                        {activeBillingType === 'CREDIT_CARD' ? (
                          <div className="invoice-checkout-card-flow">
                            {hasSavedCards && !newCardFlow ? (
                              <>
                                <InvoiceCheckoutSavedCards
                                  token={token}
                                  totalLabel={formatBrl(data.totalAmount)}
                                  methods={savedCardsValid}
                                  onSuccess={() => void load()}
                                />
                                <div className="invoice-checkout-card-flow__alt">
                                  <p className="invoice-checkout-card-flow__alt-lead">
                                    Precisa usar um cartão que ainda não está na empresa?
                                  </p>
                                  <button
                                    type="button"
                                    className="btn btn-secondary invoice-checkout-new-card-trigger"
                                    onClick={() => setNewCardFlow(true)}
                                  >
                                    Cadastrar e pagar com outro cartão
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                {hasSavedCards ? (
                                  <button
                                    type="button"
                                    className="invoice-checkout-back-to-saved"
                                    onClick={() => setNewCardFlow(false)}
                                  >
                                    Voltar aos cartões salvos
                                  </button>
                                ) : null}
                                <InvoiceCheckoutCardForm
                                  token={token}
                                  totalLabel={formatBrl(data.totalAmount)}
                                  payerDefaults={data.payerDefaults}
                                  registrationMode={hasSavedCards}
                                  onSuccess={() => void load()}
                                />
                              </>
                            )}
                          </div>
                        ) : null}

                        {activeBillingType === 'BOLETO' ? (
                          <div className="invoice-checkout-boleto">
                            {data.payment.dueDate ? (
                              <p className="invoice-checkout-boleto-due">
                                Vencimento:{' '}
                                <strong>
                                  {new Date(`${data.payment.dueDate}T12:00:00`).toLocaleDateString('pt-BR')}
                                </strong>
                              </p>
                            ) : null}

                            {data.payment.bankSlipUrl ? (
                              <a
                                className="btn btn-primary invoice-checkout-boleto-open"
                                href={data.payment.bankSlipUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Abrir e visualizar boleto
                              </a>
                            ) : (
                              <p className="invoice-checkout-muted">Gerando boleto…</p>
                            )}

                            {data.payment.boletoIdentificationField ? (
                              <>
                                <p className="invoice-checkout-boleto-or">Linha digitável</p>
                                <p className="invoice-checkout-boleto-line">
                                  {data.payment.boletoIdentificationField}
                                </p>
                                <button
                                  type="button"
                                  className="btn btn-secondary invoice-checkout-boleto-copy"
                                  onClick={() => void copyBoletoLine()}
                                >
                                  {boletoCopied ? 'Linha copiada' : 'Copiar linha digitável'}
                                </button>
                              </>
                            ) : data.payment.bankSlipUrl ? (
                              <p className="invoice-checkout-muted invoice-checkout-boleto-hint">
                                A linha digitável aparece em instantes. Você também pode pagar pelo PDF.
                              </p>
                            ) : null}

                            <p className="invoice-checkout-boleto-hint">
                              Abra o boleto para imprimir ou pagar no internet banking. O status atualiza aqui após
                              a compensação.
                            </p>
                          </div>
                        ) : null}

                        {activeBillingType === 'PIX' ? (
                          <div className="invoice-checkout-pix">
                            <p className="invoice-checkout-pix-title">Escaneie o QR Code no app do banco</p>
                            {data.payment.pixQrCodeImage ? (
                              <img
                                src={`data:image/png;base64,${data.payment.pixQrCodeImage}`}
                                alt="QR Code PIX"
                                className="invoice-checkout-pix-qr"
                              />
                            ) : (
                              <p className="invoice-checkout-muted invoice-checkout-pix-wait">
                                Gerando QR Code PIX…
                              </p>
                            )}
                            {data.payment.pixCopyPaste ? (
                              <>
                                <p className="invoice-checkout-pix-or">ou copie o código abaixo</p>
                                <button
                                  type="button"
                                  className="btn btn-primary invoice-checkout-pix-copy-btn"
                                  onClick={() => void copyPix()}
                                >
                                  {pixCopied ? 'Código PIX copiado' : 'Copiar código PIX (copia e cola)'}
                                </button>
                                {pixCopied ? (
                                  <p className="invoice-checkout-pix-done">
                                    Cole no app do banco e confirme. Esta página atualiza ao receber o
                                    pagamento.
                                  </p>
                                ) : null}
                              </>
                            ) : null}
                          </div>
                        ) : null}

                        <p className="invoice-checkout-secure-note">
                          Transação segura · Asaas · conta Movly.
                        </p>
                      </>
                    )}
                  </>
                )}
              </section>
            </div>

            <footer className="invoice-checkout-card-foot">
              Portal corporativo Movly ·{' '}
              <Link className="invoice-checkout-footer-link" to="/login">
                Acesso do RH
              </Link>
            </footer>
          </div>
        ) : null}
      </main>
    </div>
  );
}