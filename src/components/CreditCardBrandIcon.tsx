export type BrandKey =
  | 'visa'
  | 'mastercard'
  | 'amex'
  | 'elo'
  | 'hipercard'
  | 'diners'
  | 'discover'
  | 'jcb'
  | 'cabal'
  | 'aura'
  | 'generic';

const BRAND_LOGO: Record<BrandKey, string> = {
  visa: '/card-brands/visa.svg',
  mastercard: '/card-brands/mastercard.svg',
  amex: '/card-brands/amex.svg',
  elo: '/card-brands/elo.svg',
  hipercard: '/card-brands/hipercard.svg',
  diners: '/card-brands/diners.svg',
  discover: '/card-brands/discover.svg',
  jcb: '/card-brands/jcb.svg',
  cabal: '/card-brands/cabal.svg',
  aura: '/card-brands/aura.svg',
  generic: '/card-brands/generic.svg',
};

export function normalizeCardBrand(brand: string | null | undefined): BrandKey {
  const b = (brand ?? '').trim().toLowerCase();
  if (b.includes('visa')) return 'visa';
  if (b.includes('master')) return 'mastercard';
  if (b.includes('amex') || b.includes('american')) return 'amex';
  if (b.includes('elo')) return 'elo';
  if (b.includes('hiper')) return 'hipercard';
  if (b.includes('diners')) return 'diners';
  if (b.includes('discover')) return 'discover';
  if (b.includes('jcb')) return 'jcb';
  if (b.includes('cabal')) return 'cabal';
  if (b.includes('aura')) return 'aura';
  return 'generic';
}

export function brandDisplayName(brand: string | null | undefined): string {
  const key = normalizeCardBrand(brand);
  const raw = brand?.trim();
  if (key === 'generic' && raw) return raw;
  const labels: Record<BrandKey, string> = {
    visa: 'Visa',
    mastercard: 'Mastercard',
    amex: 'American Express',
    elo: 'Elo',
    hipercard: 'Hipercard',
    diners: 'Diners Club',
    discover: 'Discover',
    jcb: 'JCB',
    cabal: 'Cabal',
    aura: 'Aura',
    generic: 'Cartão',
  };
  return labels[key];
}

type Props = {
  brand: string | null | undefined;
  className?: string;
};

/** Logotipo oficial da bandeira (assets em /public/card-brands). */
export function CreditCardBrandIcon({ brand, className }: Props) {
  const key = normalizeCardBrand(brand);
  const src = BRAND_LOGO[key];
  const alt = brandDisplayName(brand);

  return (
    <img
      src={src}
      alt={alt}
      className={`corp-card-mark corp-card-mark--${key}${className ? ` ${className}` : ''}`}
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}