import { useEffect, useState } from 'react';
import {
  checkInTypeLabel,
  formatBrl,
  formatMonthKey,
  getCorporateInvoiceEmployeeCheckIns,
  getCorporateInvoiceUsage,
  getPublicInvoiceCheckoutEmployeeCheckIns,
  getPublicInvoiceCheckoutUsage,
  type PublicCheckoutUsageEmployee,
  type PublicInvoiceCheckoutDto,
  type PublicInvoiceCheckoutUsage,
} from '../api/client';

type ResolvedInvoiceUsage = NonNullable<PublicInvoiceCheckoutUsage>;

const emptyUsage: ResolvedInvoiceUsage = { employees: [], employeesWithUsageInMonth: 0 };

type Props = {
  /** Checkout público (`/pagar/:token`). */
  checkoutToken?: string;
  /** Portal logado (`/faturas`). */
  corporateMonthKey?: string;
  data: Pick<
    PublicInvoiceCheckoutDto,
    'activeEmployees' | 'unitAmount' | 'totalAmount' | 'usage' | 'monthKey' | 'monthLabel'
  >;
  /** Portal corporativo: abrir extrato por padrão. */
  defaultExtratoOpen?: boolean;
  /** Mês corrente ainda em andamento — extrato parcial até hoje. */
  billingPeriodOpen?: boolean;
};

function formatCheckInWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function InvoiceCheckoutUsageSection({
  checkoutToken,
  corporateMonthKey,
  data,
  defaultExtratoOpen = false,
  billingPeriodOpen = false,
}: Props) {
  const monthLabel = data.monthLabel ?? formatMonthKey(data.monthKey);
  const [usage, setUsage] = useState<ResolvedInvoiceUsage>(data.usage ?? emptyUsage);
  const [extratoOpen, setExtratoOpen] = useState(defaultExtratoOpen);
  const [usageLoading, setUsageLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [checkInsByEmployee, setCheckInsByEmployee] = useState<
    Record<string, Awaited<ReturnType<typeof getPublicInvoiceCheckoutEmployeeCheckIns>>>
  >({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (data.usage) {
      setUsage(data.usage);
    }
  }, [data.usage]);

  useEffect(() => {
    if (!extratoOpen || (!checkoutToken && !corporateMonthKey)) return;

    let cancelled = false;
    void (async () => {
      setUsageLoading(true);
      setLoadError(null);
      try {
        const fresh = checkoutToken
          ? await getPublicInvoiceCheckoutUsage(checkoutToken)
          : await getCorporateInvoiceUsage(corporateMonthKey!);
        if (!cancelled) setUsage(fresh ?? emptyUsage);
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error ? e.message : 'Não foi possível carregar o extrato.');
        }
      } finally {
        if (!cancelled) setUsageLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [extratoOpen, checkoutToken, corporateMonthKey]);

  const toggleEmployee = async (row: PublicCheckoutUsageEmployee) => {
    if (expandedId === row.employeeId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(row.employeeId);
    setLoadError(null);
    if (checkInsByEmployee[row.employeeId]) return;

    setLoadingId(row.employeeId);
    try {
      const detail = checkoutToken
        ? await getPublicInvoiceCheckoutEmployeeCheckIns(checkoutToken, row.employeeId)
        : await getCorporateInvoiceEmployeeCheckIns(corporateMonthKey!, row.employeeId);
      setCheckInsByEmployee((prev) => ({ ...prev, [row.employeeId]: detail }));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Não foi possível carregar os check-ins.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <section className="invoice-checkout-summary" aria-label="Resumo da fatura">
      <div className="invoice-checkout-summary-head">
        <h2 className="invoice-checkout-section-title">Resumo</h2>
        <button
          type="button"
          className="invoice-checkout-summary-toggle"
          aria-expanded={extratoOpen}
          onClick={() => {
            setExtratoOpen((open) => !open);
            if (extratoOpen) {
              setExpandedId(null);
              setLoadError(null);
            }
          }}
        >
          {extratoOpen ? 'Ocultar extrato' : 'Ver extrato completo'}
        </button>
      </div>

      <ul className="invoice-checkout-lines">
        <li>
          <span>Colaboradores cobrados (com uso no mês)</span>
          <strong>{data.activeEmployees}</strong>
        </li>
        <li>
          <span>Benefício por colaborador</span>
          <strong>{formatBrl(data.unitAmount)}</strong>
        </li>
        <li>
          <span>{billingPeriodOpen ? 'Com uso no app até agora' : 'Com uso no app no mês'}</span>
          <strong>{usage.employeesWithUsageInMonth}</strong>
        </li>
        <li className="invoice-checkout-lines__total">
          <span>Total</span>
          <strong>{formatBrl(data.totalAmount)}</strong>
        </li>
      </ul>

      {extratoOpen ? (
        <div className="invoice-checkout-usage-detail">
          <p className="invoice-checkout-usage-detail-lead">
            {usageLoading ? (
              'Carregando extrato do mês…'
            ) : usage.employees.length > 0 ? (
              <>
                Referente a <strong>{monthLabel}</strong>
                {billingPeriodOpen ? ' (mês em andamento)' : ''} — {usage.employees.length}{' '}
                colaborador(es) na fatura ou com uso no app. Toque no nome para ver os check-ins
                {billingPeriodOpen ? ' registrados até agora' : ''}.
              </>
            ) : data.activeEmployees > 0 ? (
              <>
                Há {data.activeEmployees} colaborador(es) na fatura de <strong>{monthLabel}</strong>, mas
                ainda não conseguimos listar o detalhe. Fale com o time Movly se persistir.
              </>
            ) : (
              'Nenhum colaborador com uso ou cobrança neste mês.'
            )}
          </p>
          {loadError ? <p className="invoice-checkout-error">{loadError}</p> : null}
          <ul className="invoice-checkout-employee-list">
            {usage.employees.map((row) => {
              const expanded = expandedId === row.employeeId;
              const detail = checkInsByEmployee[row.employeeId];
              const usageDays = row.memberCheckInDaysInMonth + row.dailyPassVisitDaysInMonth;
              return (
                <li key={row.employeeId} className="invoice-checkout-employee-item">
                  <button
                    type="button"
                    className={`invoice-checkout-employee-trigger${expanded ? ' is-open' : ''}`}
                    aria-expanded={expanded}
                    onClick={() => void toggleEmployee(row)}
                  >
                    <span className="invoice-checkout-employee-name">{row.name}</span>
                    <span className="invoice-checkout-employee-meta">
                      {row.includedInMonthlyInvoice ? (
                        <span className="invoice-checkout-badge invoice-checkout-badge--billed">
                          Na fatura · {formatBrl(row.invoiceLineAmount)}
                        </span>
                      ) : (
                        <span className="invoice-checkout-badge">Fora da fatura</span>
                      )}
                      <span className="invoice-checkout-employee-usage">
                        {usageDays > 0
                          ? `${row.memberCheckInDaysInMonth}d plano · ${row.dailyPassVisitDaysInMonth}d diária`
                          : 'Sem uso no mês'}
                      </span>
                    </span>
                  </button>
                  {expanded ? (
                    <div className="invoice-checkout-employee-panel">
                      {loadingId === row.employeeId ? (
                        <p className="invoice-checkout-muted">Carregando check-ins…</p>
                      ) : detail ? (
                        detail.checkIns.length === 0 ? (
                          <p className="invoice-checkout-muted">Nenhum check-in neste mês.</p>
                        ) : (
                          <ul className="invoice-checkout-checkin-list">
                            {detail.checkIns.map((c) => (
                              <li key={c.id}>
                                <span>{formatCheckInWhen(c.validatedAt)}</span>
                                <span>{c.unitName}</span>
                                <span className="invoice-checkout-checkin-type">
                                  {checkInTypeLabel(c.type)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )
                      ) : null}
                      {row.subscriptionPlanName ? (
                        <p className="invoice-checkout-employee-plan invoice-checkout-muted">
                          Plano: {row.subscriptionPlanName}
                        </p>
                      ) : null}
                      {row.invoiceExclusionReason ? (
                        <p className="invoice-checkout-employee-plan invoice-checkout-muted">
                          {row.invoiceExclusionReason}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}