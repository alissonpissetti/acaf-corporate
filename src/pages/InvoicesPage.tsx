import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  formatBrl,
  formatMonthKey,
  getInvoice,
  listInvoices,
  type CorporateInvoiceDetailDto,
  type InvoiceDto,
} from '../api/client';
import { CorporatePaymentMethodsPanel } from '../components/CorporatePaymentMethodsPanel';
import { InvoiceCheckoutUsageSection } from './InvoiceCheckoutUsageSection';
import './DashboardPage.css';
import './InvoicesPage.css';

function currentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function monthCardParts(monthKey: string): { shortMonth: string; year: string } {
  const [year, month] = monthKey.split('-');
  const date = new Date(Number(year), Number(month) - 1, 1);
  const raw = date.toLocaleDateString('pt-BR', { month: 'short' }).replace(/\./g, '');
  return {
    shortMonth: raw.charAt(0).toUpperCase() + raw.slice(1),
    year: year ?? '',
  };
}

type PeriodKind = 'current' | 'past' | 'future';

function periodKind(monthKey: string): PeriodKind {
  const current = currentMonthKey();
  if (monthKey === current) return 'current';
  if (monthKey > current) return 'future';
  return 'past';
}

function invoiceStatusLabel(inv: Pick<InvoiceDto, 'status' | 'monthKey'>): string {
  if (inv.status === 'paid') return 'Fechada';
  if (periodKind(inv.monthKey) === 'future') return 'Futura';
  if (periodKind(inv.monthKey) === 'current') return 'Em aberto';
  if (inv.status === 'open') return 'Pendente';
  return 'Em aberto';
}

export function InvoicesPage() {
  const location = useLocation();
  const currentChipRef = useRef<HTMLButtonElement>(null);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [selected, setSelected] = useState<CorporateInvoiceDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sortedInvoices = useMemo(() => {
    const current = currentMonthKey();
    const copy = [...invoices].sort((a, b) => b.monthKey.localeCompare(a.monthKey));
    const idx = copy.findIndex((r) => r.monthKey === current);
    if (idx > 0) {
      const [cur] = copy.splice(idx, 1);
      copy.unshift(cur);
    }
    return copy;
  }, [invoices]);

  const loadDetail = async (monthKey: string) => {
    setDetailLoading(true);
    setError(null);
    try {
      const detail = await getInvoice(monthKey);
      setSelected(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar fatura.');
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    const current = currentMonthKey();
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const [rows, currentDetail] = await Promise.all([listInvoices(), getInvoice(current)]);
        setInvoices(
          rows.some((r) => r.monthKey === current)
            ? rows
            : [
                {
                  id: currentDetail.id,
                  monthKey: currentDetail.monthKey,
                  activeEmployees: currentDetail.activeEmployees,
                  unitAmount: currentDetail.unitAmount,
                  totalAmount: currentDetail.totalAmount,
                  status: currentDetail.status,
                  generatedAt: currentDetail.generatedAt,
                },
                ...rows,
              ],
        );
        setSelected(currentDetail);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Erro ao carregar faturas.');
        try {
          const rows = await listInvoices();
          setInvoices(rows);
          if (rows.some((r) => r.monthKey === current)) {
            await loadDetail(current);
          }
        } catch {
          /* mantém erro principal */
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [location.key]);

  const selectMonth = async (monthKey: string) => {
    if (selected?.monthKey === monthKey) return;
    await loadDetail(monthKey);
  };

  const selectedKey = selected?.monthKey;

  useEffect(() => {
    if (loading || selectedKey !== currentMonthKey()) return;
    currentChipRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'start',
    });
  }, [loading, selectedKey]);
  const isPaid = selected?.status === 'paid';
  const isCurrentOpen =
    selected != null && periodKind(selected.monthKey) === 'current' && selected.status !== 'paid';
  const usageCount = selected?.usage?.employeesWithUsageInMonth ?? 0;

  return (
    <div className="page-stack portal-invoices-page">
      <header className="page-header">
        <h1>Faturas mensais</h1>
        <p className="page-lead">
          Ao abrir, você vê a prévia da fatura do mês atual (em aberto). Navegue pelos chips para meses
          fechados ou pendentes.
        </p>
      </header>

      {error && <p className="page-error">{error}</p>}

      <CorporatePaymentMethodsPanel />

      {loading ? (
        <p className="empty-state">Carregando faturas…</p>
      ) : sortedInvoices.length === 0 ? (
        <p className="empty-state">Nenhuma fatura gerada.</p>
      ) : (
        <>
          <div className="invoice-month-rail" role="tablist" aria-label="Faturas por mês">
            {sortedInvoices.map((inv) => {
              const { shortMonth, year } = monthCardParts(inv.monthKey);
              const kind = periodKind(inv.monthKey);
              const status = invoiceStatusLabel(inv);
              const isSelected = selectedKey === inv.monthKey;
              return (
                <button
                  key={inv.id}
                  ref={kind === 'current' ? currentChipRef : undefined}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`invoice-month-chip${isSelected ? ' is-selected' : ''}${
                    kind === 'current' ? ' is-current' : ''
                  }${inv.status === 'paid' ? ' is-closed' : ' is-open'}`}
                  onClick={() => void selectMonth(inv.monthKey)}
                >
                  <span className="invoice-month-chip__month">{shortMonth}</span>
                  <span className="invoice-month-chip__year">{year}</span>
                  <span className="invoice-month-chip__amount">{formatBrl(inv.totalAmount)}</span>
                  <span
                    className={`invoice-month-chip__status${
                      inv.status === 'paid' ? ' invoice-month-chip__status--closed' : ''
                    }`}
                  >
                    {status}
                  </span>
                </button>
              );
            })}
          </div>

          {selected ? (
            <section className={`panel portal-invoice-detail${isPaid ? ' portal-invoice-detail--paid' : ''}`}>
              <div className="panel-header portal-invoice-detail__head">
                <div className="portal-invoice-detail__titles">
                  <p className="portal-invoice-detail__eyebrow">
                    {periodKind(selected.monthKey) === 'current'
                      ? 'Fatura em andamento'
                      : isPaid
                        ? 'Fatura fechada'
                        : 'Fatura em aberto'}
                  </p>
                  <h2>{formatMonthKey(selected.monthKey)}</h2>
                  <p className="portal-invoice-detail__subtitle">
                    {selected.activeEmployees > 0
                      ? `${selected.activeEmployees} colaborador(es) cobrado(s)`
                      : 'Nenhum colaborador cobrado neste mês'}{' '}
                    ·{' '}
                    {usageCount > 0
                      ? `${usageCount} com uso no app ${isCurrentOpen ? 'até agora' : 'no mês'}`
                      : isCurrentOpen
                        ? 'sem uso registrado até agora'
                        : 'sem uso registrado no mês'}
                  </p>
                  {isCurrentOpen ? (
                    <p className="portal-invoice-detail__open-hint">
                      O mês ainda não fechou: o total considera só colaboradores ativos com uso no app
                      (check-in ou diária) até o momento. O pagamento fica disponível após o encerramento
                      do período.
                    </p>
                  ) : null}
                </div>
                <div className="portal-invoice-detail__amount" aria-label="Valor total">
                  <span className="portal-invoice-detail__amount-label">Total</span>
                  <strong className="portal-invoice-detail__amount-value">
                    {formatBrl(selected.totalAmount)}
                  </strong>
                  <span className={`badge ${isPaid ? 'badge-success' : 'badge-muted'}`}>
                    {invoiceStatusLabel(selected)}
                  </span>
                </div>
              </div>

              {detailLoading ? (
                <div className="panel-body">
                  <p className="page-loading">Atualizando…</p>
                </div>
              ) : (
                <>
                  <dl className="portal-invoice-kpis">
                    <div>
                      <dt>Benefício / colaborador</dt>
                      <dd>{formatBrl(selected.unitAmount)}</dd>
                    </div>
                    <div>
                      <dt>Colaboradores cobrados</dt>
                      <dd>{selected.activeEmployees}</dd>
                    </div>
                    <div>
                      <dt>Geração</dt>
                      <dd>{new Date(selected.generatedAt).toLocaleDateString('pt-BR')}</dd>
                    </div>
                    {selected.paidAt ? (
                      <div>
                        <dt>Pagamento</dt>
                        <dd>{new Date(selected.paidAt).toLocaleDateString('pt-BR')}</dd>
                      </div>
                    ) : null}
                  </dl>

                  <div className="portal-invoice-detail__usage">
                    <InvoiceCheckoutUsageSection
                      corporateMonthKey={selected.monthKey}
                      defaultExtratoOpen
                      billingPeriodOpen={isCurrentOpen}
                      data={{
                        activeEmployees: selected.activeEmployees,
                        unitAmount: selected.unitAmount,
                        totalAmount: selected.totalAmount,
                        usage: selected.usage,
                        monthKey: selected.monthKey,
                        monthLabel: formatMonthKey(selected.monthKey),
                      }}
                    />
                  </div>

                  <div className="panel-body portal-invoice-detail__foot">
                    {isPaid && selected.receiptUrl ? (
                      <a
                        className="btn btn-primary"
                        href={selected.receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Comprovante Asaas
                      </a>
                    ) : selected.checkoutPath && !isCurrentOpen ? (
                      isPaid ? (
                        <Link
                          className="btn btn-primary"
                          to={selected.checkoutPath}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Resumo do pagamento
                        </Link>
                      ) : (
                        <Link className="btn btn-primary" to={selected.checkoutPath}>
                          Pagar esta fatura
                        </Link>
                      )
                    ) : null}
                    <p className="portal-invoice-detail__formula">
                      {selected.activeEmployees} × {formatBrl(selected.unitAmount)} ={' '}
                      {formatBrl(selected.totalAmount)}
                    </p>
                  </div>
                </>
              )}
            </section>
          ) : (
            <p className="empty-state">Selecione um mês acima.</p>
          )}
        </>
      )}
    </div>
  );
}