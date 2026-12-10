import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { formatBrl, formatMonthKey } from '../api/client';
import { createBenefitSchedule, fetchBenefitPolicy, type BenefitPolicySummary } from '../api/benefit';
import { useCorporate } from '../corporateContext';
import { useFlash } from '../flashContext';
import {
  digitsFromAmount,
  formatBrlInputFromDigits,
  mergeMoneyDigitsOnInput,
  parseBrlInputDigits,
} from '../utils/moneyInput';
import './DashboardPage.css';
import './BenefitPolicyPage.css';

type VigenciaChoice = 'current' | 'next';

function currentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function nextCalendarMonthKey(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function BenefitPolicyPage() {
  const flash = useFlash();
  const { company } = useCorporate();
  const [policy, setPolicy] = useState<BenefitPolicySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [amountDigits, setAmountDigits] = useState('');
  const [vigenciaChoice, setVigenciaChoice] = useState<VigenciaChoice>('current');

  const monthCurrent = useMemo(() => currentMonthKey(), []);
  const monthNext = useMemo(() => nextCalendarMonthKey(), []);

  const load = () => {
    setLoading(true);
    setError(null);
    fetchBenefitPolicy()
      .then((data) => {
        setPolicy(data);
        setAmountDigits(digitsFromAmount(data.currentAmount));
        setVigenciaChoice('current');
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const value = parseBrlInputDigits(amountDigits);
      if (value == null || !(value >= 0)) {
        flash.error('Informe o valor por colaborador em reais.');
        return;
      }
      const effectiveMonth = vigenciaChoice === 'current' ? monthCurrent : monthNext;
      await createBenefitSchedule({ effectiveMonth, amountPerEmployee: value });
      flash.success(
        'Configuração salva. Vale para as próximas mensalidades; meses já fechados não são alterados.',
      );
      load();
    } catch (err) {
      flash.error(err instanceof Error ? err.message : 'Falha ao salvar.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !policy) {
    return <p className="page-loading">Carregando configurações…</p>;
  }

  return (
    <div className="page-stack benefit-page">
      <header className="page-header">
        <h1>Configuração</h1>
        <p className="page-lead">
          {company?.tradeName ?? 'Sua empresa'} · repasse mensal por colaborador com uso no benefício
        </p>
      </header>

      {error && <p className="page-error">{error}</p>}

      {policy && (
        <>
          <section className="corp-hero movly-grain" aria-label="Repasse vigente">
            <div className="corp-hero-main">
              <p className="corp-hero-label">Repasse vigente (por colaborador / mês)</p>
              <p className="benefit-hero-amount">{formatBrl(policy.currentAmount)}</p>
              <p className="corp-hero-meta">
                No app, cada colaborador paga a diferença entre o valor do plano e este repasse. A empresa
                recebe a cobrança na{' '}
                <Link to="/faturas" className="corp-hero-link">
                  fatura mensal
                </Link>
                .
              </p>
            </div>
            <div className="corp-hero-side">
              <p className="corp-hero-meta" style={{ margin: 0, textAlign: 'right' }}>
                Vigência desde
                <br />
                <strong>{formatMonthKey(policy.currentEffectiveMonth)}</strong>
              </p>
            </div>
          </section>

          <div className="corp-stats corp-stats--benefit">
            <div className="corp-stat">
              <span className="stat-label">Mínimo permitido</span>
              <strong className="stat-value">{formatBrl(policy.bounds.min)}</strong>
            </div>
            <div className="corp-stat">
              <span className="stat-label">Máximo permitido</span>
              <strong className="stat-value">{formatBrl(policy.bounds.max)}</strong>
            </div>
            <div className="corp-stat">
              <span className="stat-label">Próxima alteração</span>
              <strong className="stat-value" style={{ fontSize: '1.125rem' }}>
                {policy.nextScheduled
                  ? `${formatMonthKey(policy.nextScheduled.effectiveMonth)} · ${formatBrl(policy.nextScheduled.amountPerEmployee)}`
                  : '—'}
              </strong>
            </div>
          </div>

          <div className="benefit-layout">
            <section className="panel" aria-labelledby="benefit-form-title">
              <div className="panel-header">
                <h2 id="benefit-form-title">Agendar novo valor</h2>
              </div>
              <div className="panel-body">
                <p className="benefit-callout" style={{ marginBottom: 16 }}>
                  Informe o valor em reais. Por padrão a alteração vale <strong>neste mês</strong> e já atualiza a{' '}
                  <Link to="/faturas">fatura em aberto</Link>. Você pode optar pelo próximo mês se preferir
                  manter o ciclo atual. Meses já fechados não são alterados.
                </p>
                <form onSubmit={onSubmit}>
                  <div className="benefit-form-grid">
                    <div className="field">
                      <label htmlFor="benefit-amount">Valor por colaborador</label>
                      <input
                        id="benefit-amount"
                        className="benefit-money-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="R$ 0,00"
                        value={formatBrlInputFromDigits(amountDigits)}
                        onChange={(ev) =>
                          setAmountDigits(mergeMoneyDigitsOnInput(ev.target.value))
                        }
                        disabled={busy}
                        aria-describedby="benefit-amount-hint"
                      />
                      <p id="benefit-amount-hint" className="field-hint">
                        {policy
                          ? `Faixa permitida: ${formatBrl(policy.bounds.min)} a ${formatBrl(policy.bounds.max)}`
                          : null}
                      </p>
                    </div>

                    <fieldset className="benefit-vigencia-fieldset">
                      <legend className="benefit-vigencia-legend">
                        A partir de quando esse valor passa a valer?
                      </legend>
                      <div className="benefit-vigencia-options" role="radiogroup" aria-required="true">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={vigenciaChoice === 'current'}
                          className={`benefit-vigencia-option${vigenciaChoice === 'current' ? ' is-selected' : ''}`}
                          onClick={() => setVigenciaChoice('current')}
                          disabled={busy}
                        >
                          <span className="benefit-vigencia-option__title">Neste mês</span>
                          <span className="benefit-vigencia-option__meta">
                            {formatMonthKey(monthCurrent)} — aplica na fatura atual em aberto
                          </span>
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={vigenciaChoice === 'next'}
                          className={`benefit-vigencia-option${vigenciaChoice === 'next' ? ' is-selected' : ''}`}
                          onClick={() => setVigenciaChoice('next')}
                          disabled={busy}
                        >
                          <span className="benefit-vigencia-option__title">A partir do próximo mês</span>
                          <span className="benefit-vigencia-option__meta">
                            Competência {formatMonthKey(monthNext)}
                          </span>
                        </button>
                      </div>
                      <p className="benefit-vigencia-hint">
                        {vigenciaChoice === 'current' ? (
                          <>
                            O novo repasse passa a valer já neste mês e recalcula a{' '}
                            <Link to="/faturas">fatura em aberto</Link> (colaboradores faturáveis × novo
                            valor). Faturas de meses anteriores permanecem como estão.
                          </>
                        ) : (
                          'A fatura do mês corrente mantém o repasse já vigente; a mudança entra só a partir do próximo ciclo mensal.'
                        )}
                      </p>
                    </fieldset>

                    <div className="benefit-form-actions">
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={busy || !amountDigits}
                      >
                        {busy ? 'Salvando…' : 'Salvar configuração'}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </section>

            <section className="panel" aria-labelledby="benefit-history-title">
              <div className="panel-header">
                <h2 id="benefit-history-title">Histórico</h2>
                <span className="badge badge-muted">{policy.schedules.length} registro(s)</span>
              </div>
              <div className="panel-body">
                {policy.schedules.length === 0 ? (
                  <p className="benefit-schedule-empty">
                    Nenhum agendamento além do padrão da plataforma. O primeiro valor personalizado aparecerá
                    aqui.
                  </p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Competência</th>
                          <th>Valor</th>
                          <th>Registrado em</th>
                        </tr>
                      </thead>
                      <tbody>
                        {policy.schedules.map((s) => (
                          <tr key={s.id}>
                            <td>{formatMonthKey(s.effectiveMonth)}</td>
                            <td>
                              <strong>{formatBrl(s.amountPerEmployee)}</strong>
                            </td>
                            <td>
                              {new Date(s.createdAt).toLocaleString('pt-BR', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}