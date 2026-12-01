import { useCallback, useEffect, useState } from 'react';
import {
  listCompanyPaymentMethods,
  removeCompanyPaymentMethod,
  setDefaultCompanyPaymentMethod,
  type CompanyPaymentMethodDto,
} from '../api/client';
import { useCorporate } from '../corporateContext';
import { companyPayerDefaults } from '../utils/companyPayerDefaults';
import { CorporateSaveCardForm } from './CorporateSaveCardForm';
import { SavedPaymentMethodCard } from './SavedPaymentMethodCard';
import './CorporatePaymentMethodsPanel.css';

export function CorporatePaymentMethodsPanel() {
  const { company } = useCorporate();
  const payerDefaults = companyPayerDefaults(company);

  const [methods, setMethods] = useState<CompanyPaymentMethodDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const rows = await listCompanyPaymentMethods();
      setMethods(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar os cartões.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDefault = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await setDefaultCompanyPaymentMethod(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível definir o cartão padrão.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (id: string) => {
    if (!window.confirm('Remover este cartão? Faturas futuras não serão debitadas nele.')) return;
    setBusyId(id);
    setError(null);
    try {
      await removeCompanyPaymentMethod(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível remover o cartão.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel corp-payment-panel" aria-labelledby="corp-payment-panel-title">
      <div className="panel-header corp-payment-panel__head">
        <div>
          <h2 id="corp-payment-panel-title">Pagamento das faturas</h2>
          <p className="corp-payment-panel__lead">
            Cadastre um cartão de crédito para débito automático das faturas mensais fechadas. O cartão
            padrão também aparece no link de pagamento.
          </p>
        </div>
        {!showForm && (
          <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
            Adicionar cartão
          </button>
        )}
      </div>

      <div className="panel-body corp-payment-panel__body">
        {error ? <p className="page-error">{error}</p> : null}

        {loading ? (
          <p className="empty-state">Carregando cartões…</p>
        ) : (
          <>
            {methods.length === 0 ? (
              <p className="empty-state">
                Nenhum cartão salvo. Adicione um cartão corporativo para recorrência mensal.
              </p>
            ) : (
              <>
                {methods.every((m) => !m.isDefault || m.isExpired) ? (
                  <p className="corp-payment-panel__default-note">
                    Defina um cartão padrão para habilitar o débito automático das faturas.
                  </p>
                ) : null}
                <ul className="corp-payment-cards-grid">
                  {methods.map((m) => (
                    <li key={m.id}>
                      <SavedPaymentMethodCard
                        method={m}
                        actions={
                          <>
                            {!m.isDefault && !m.isExpired ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={busyId === m.id}
                                onClick={() => void handleDefault(m.id)}
                              >
                                Tornar padrão
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busyId === m.id}
                              onClick={() => void handleRemove(m.id)}
                            >
                              Remover
                            </button>
                          </>
                        }
                      />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}

        {showForm ? (
          <div className="corp-payment-panel__form">
            <h3 className="corp-payment-panel__form-title">Novo cartão</h3>
            <p className="corp-payment-panel__form-lead">
              Tokenização é feita no Asaas (não guardamos o número completo). Em ambiente de testes, ative
              &quot;Tokenização de cartão&quot; em sandbox.asaas.com → Minha conta → Configurações →
              Sandbox.
            </p>
            <CorporateSaveCardForm
              payerDefaults={payerDefaults}
              onSuccess={() => {
                setShowForm(false);
                void load();
              }}
              onCancel={() => setShowForm(false)}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}