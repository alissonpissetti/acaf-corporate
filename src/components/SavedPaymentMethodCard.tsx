import { CreditCardBrandIcon, normalizeCardBrand } from './CreditCardBrandIcon';
import type { CompanyPaymentMethodDto } from '../api/client';

type Props = {
  method: CompanyPaymentMethodDto;
  actions?: React.ReactNode;
};

export function SavedPaymentMethodCard({ method, actions }: Props) {
  const expiry = `${method.expiryMonth}/${method.expiryYear.slice(-2)}`;
  const brandKey = normalizeCardBrand(method.brand);

  return (
    <article
      className={`corp-saved-card${method.isDefault ? ' is-default' : ''}${method.isExpired ? ' is-expired' : ''}`}
    >
      <div className="corp-saved-card__inner" data-brand={brandKey}>
        <div className="corp-saved-card__top">
          <span className="corp-saved-card__chip" aria-hidden />
          <div className="corp-saved-card__top-end">
            {method.isDefault ? (
              <span className="corp-saved-card__default-tag" title="Cartão padrão para recorrência">
                Padrão
              </span>
            ) : null}
            {method.isExpired ? <span className="corp-saved-card__expired-tag">Expirado</span> : null}
            <div className="corp-saved-card__brand-slot">
              <CreditCardBrandIcon brand={method.brand} />
            </div>
          </div>
        </div>

        <p className="corp-saved-card__number" aria-label={`Final ${method.lastFourDigits}`}>
          <span className="corp-saved-card__dots">••••</span>
          <span className="corp-saved-card__dots">••••</span>
          <span className="corp-saved-card__dots">••••</span>
          <span className="corp-saved-card__last">{method.lastFourDigits}</span>
        </p>

        <div className="corp-saved-card__footer">
          <div className="corp-saved-card__holder-block">
            <span className="corp-saved-card__label">Titular</span>
            <span className="corp-saved-card__holder" title={method.holderName}>
              {method.holderName}
            </span>
          </div>
          <div className="corp-saved-card__exp-block">
            <span className="corp-saved-card__label">Validade</span>
            <span className="corp-saved-card__exp">{expiry}</span>
          </div>
        </div>
      </div>
      {actions ? <div className="corp-saved-card__actions">{actions}</div> : null}
    </article>
  );
}