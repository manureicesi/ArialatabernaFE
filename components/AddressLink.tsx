import React from 'react';
import { useI18n } from '../i18n/LanguageContext';

/** Só se aceptan ligazóns http(s), para que un valor mal configurado non poida executar código. */
export const safeExternalUrl = (raw: string | null | undefined): string | null => {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
};

interface AddressLinkProps {
  address: string;
  mapsUrl?: string | null;
  className?: string;
}

/** Enderezo configurable no backend; se hai URL de Google Maps, abre o mapa nunha pestana nova. */
const AddressLink: React.FC<AddressLinkProps> = ({ address, mapsUrl, className = '' }) => {
  const { t } = useI18n();
  const href = safeExternalUrl(mapsUrl);
  if (!address && !href) return null;

  if (!href) return <span className={className}>{address}</span>;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={t.common.viewOnMap}
      className={`group inline-flex items-center gap-2 hover:underline underline-offset-4 ${className}`}
    >
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-4 w-4 shrink-0 text-[#8aa64a]" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
      </svg>
      <span>{address || t.common.viewOnMap}</span>
      <span className="sr-only"> ({t.common.viewOnMap}, {t.common.opensNewTab})</span>
    </a>
  );
};

export default AddressLink;
