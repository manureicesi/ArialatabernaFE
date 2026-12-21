import { useEffect } from 'react';
import { seoFor, NOINDEX_SECTIONS } from '../i18n/seo';
import type { Lang } from '../i18n/translations';
import { Section } from '../types';

const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const setLink = (rel: string, href: string) => {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
};

const CANONICAL_PATH: Partial<Record<Section, string>> = {
  [Section.HOME]: '/',
  [Section.EVENTS]: '/axenda',
  [Section.GALLERY]: '/galeria',
  [Section.MENU]: '/carta',
  [Section.RESERVATIONS]: '/reservas',
  [Section.PROJECTS]: '/proxectos',
  [Section.CAREERS]: '/equipo',
  [Section.LEGAL]: '/legal',
  [Section.PRIVACY]: '/privacidade',
  [Section.COOKIES]: '/cookies',
};

/** Actualiza título, descrición, canonical, Open Graph e robots segundo a sección e o idioma. */
export const useSeo = (section: Section, lang: Lang, opts: { noindex?: boolean } = {}) => {
  const noindex = !!opts.noindex || NOINDEX_SECTIONS.includes(section);
  useEffect(() => {
    const { title, description } = seoFor(lang, section);
    const url = window.location.origin + (CANONICAL_PATH[section] ?? '/');
    document.documentElement.lang = lang;
    document.title = title;
    setMeta('meta[name="description"]', 'name', 'description', description);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', url);
    setMeta('meta[property="og:locale"]', 'property', 'og:locale', lang === 'gl' ? 'gl_ES' : lang === 'es' ? 'es_ES' : 'en_GB');
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    setMeta('meta[name="robots"]', 'name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    setLink('canonical', url);
  }, [section, lang, noindex]);
};
