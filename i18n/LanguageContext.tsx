import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_LANG, LANGS, Lang, Messages, translations } from './translations';

const STORAGE_KEY = 'ariala_lang';

const isLang = (value: unknown): value is Lang => LANGS.some((l) => l.code === value);

/**
 * Idioma inicial: ?lang= na URL (para compartir ligazóns) > idioma gardado > galego.
 * Non se detecta o idioma do navegador: a web abre sempre en galego por defecto.
 */
const getInitialLang = (): Lang => {
  if (typeof window === 'undefined') return DEFAULT_LANG;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang');
    if (isLang(fromUrl)) return fromUrl;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // localStorage pode non estar dispoñible (modo privado, etc.)
  }
  return DEFAULT_LANG;
};

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Messages;
  locale: string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(getInitialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    // Retirar ?lang= da URL para que non prevaleza sobre a elección do usuario.
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
  }, []);

  const t = translations[lang];
  const locale = LANGS.find((l) => l.code === lang)?.locale ?? 'gl-ES';

  // Gardar sempre o idioma activo (tamén o que chega por ?lang= nunha ligazón).
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignorar
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.description);
  }, [lang, t]);

  const value = useMemo(() => ({ lang, setLang, t, locale }), [lang, setLang, t, locale]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useI18n = (): LanguageContextValue => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useI18n debe usarse dentro de <LanguageProvider>');
  return ctx;
};

/** Traduce un valor que vén do backend (categoría, tipo de viño...) se hai tradución; se non, devólveo tal cal. */
export const translateValue = (map: Record<string, string>, value: string | undefined | null): string => {
  const raw = String(value ?? '');
  return map[raw] ?? map[raw.trim()] ?? raw;
};

/** Renderiza `**negriña**` dentro dun texto. */
export const RichText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <React.Fragment key={i}>{part}</React.Fragment>
    )}
  </>
);
