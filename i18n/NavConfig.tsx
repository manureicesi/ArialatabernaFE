import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Section } from '../types';
import { backendApi, BackendNavItem } from '../services/backendApi';
import { useI18n } from './LanguageContext';
import type { Lang } from './translations';

/** Entradas configurables do menú da web, na orde por defecto. A clave coincide co id da sección. */
export const NAV_SECTIONS: Array<{ key: string; section: Section }> = [
  { key: 'home', section: Section.HOME },
  { key: 'events', section: Section.EVENTS },
  { key: 'gallery', section: Section.GALLERY },
  { key: 'menu', section: Section.MENU },
  { key: 'reservations', section: Section.RESERVATIONS },
  { key: 'projects', section: Section.PROJECTS },
  { key: 'careers', section: Section.CAREERS },
];

/** Nome configurado para o idioma; se falta, o do idioma por defecto (galego); se tampouco, o texto orixinal da web. */
export const pickLabel = (item: BackendNavItem | undefined, lang: Lang, fallback: string): string => {
  const own = lang === 'es' ? item?.labelEs : lang === 'en' ? item?.labelEn : item?.labelGl;
  return (own && own.trim()) || (item?.labelGl && item.labelGl.trim()) || fallback;
};

type NavValue = {
  /** Entradas ordenadas e co nome xa resolvido para o idioma activo. */
  items: Array<{ key: string; id: Section; label: string }>;
  labelFor: (section: Section) => string;
  /** Secciones que o admin ocultou (o inicio nunca se oculta). */
  isHidden: (section: Section) => boolean;
  config: BackendNavItem[];
  refresh: () => void;
};

const NavContext = createContext<NavValue | null>(null);

export const NavConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t, lang } = useI18n();
  const [config, setConfig] = useState<BackendNavItem[]>([]);

  const refresh = useCallback(() => {
    backendApi
      .getNav()
      .then((list) => setConfig(Array.isArray(list) ? list : []))
      .catch(() => {
        // backend antigo ou en mantemento: valen a orde e os nomes por defecto
      });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo<NavValue>(() => {
    const byKey = new Map(config.map((c) => [c.key, c]));
    const ordered = [
      ...config.map((c) => NAV_SECTIONS.find((n) => n.key === c.key)).filter((n): n is { key: string; section: Section } => !!n),
      ...NAV_SECTIONS.filter((n) => !byKey.has(n.key)),
    ];
    const hidden = new Set(config.filter((c) => c.visible === false && c.key !== 'home').map((c) => c.key));
    const items = ordered.filter((n) => !hidden.has(n.key)).map((n) => ({
      key: n.key,
      id: n.section,
      label: pickLabel(byKey.get(n.key), lang, (t.nav as Record<string, string>)[n.key] ?? n.key),
    }));
    return {
      items,
      labelFor: (section) => items.find((i) => i.id === section)?.label ?? '',
      isHidden: (section) => NAV_SECTIONS.some((n) => n.section === section && hidden.has(n.key)),
      config,
      refresh,
    };
  }, [config, lang, t, refresh]);

  return <NavContext.Provider value={value}>{children}</NavContext.Provider>;
};

export const useNav = (): NavValue => {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error('useNav must be used inside NavConfigProvider');
  return ctx;
};
