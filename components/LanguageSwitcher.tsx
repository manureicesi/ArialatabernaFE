import React from 'react';
import { LANGS } from '../i18n/translations';
import { useI18n } from '../i18n/LanguageContext';

interface LanguageSwitcherProps {
  /** Esquema de cor segundo o fondo. */
  tone?: 'light' | 'dark';
  className?: string;
}

const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ tone = 'dark', className = '' }) => {
  const { lang, setLang, t } = useI18n();
  const idle = tone === 'light' ? 'text-white/50 hover:text-white' : 'text-black/40 hover:text-black';
  const sep = tone === 'light' ? 'text-white/20' : 'text-black/20';

  return (
    <div role="group" aria-label={t.common.language} className={`flex items-center gap-1.5 text-[11px] font-bold tracking-widest ${className}`}>
      {LANGS.map((l, i) => (
        <React.Fragment key={l.code}>
          {i > 0 && <span className={sep} aria-hidden="true">/</span>}
          <button
            type="button"
            lang={l.code}
            onClick={() => setLang(l.code)}
            aria-pressed={lang === l.code}
            aria-label={l.name}
            title={l.name}
            className={`px-0.5 transition-colors ${lang === l.code ? 'text-[#8aa64a]' : idle}`}
          >
            {l.label}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};

export default LanguageSwitcher;
