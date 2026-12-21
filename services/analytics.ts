/** Analítica propia: avisa ao backend de cada páxina vista (sen cookies nin datos persoais). */

const OPT_OUT_KEY = 'ariala-no-track';

export const isTrackingDisabled = (): boolean => {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
};

export const setTrackingDisabled = (disabled: boolean) => {
  try {
    if (disabled) localStorage.setItem(OPT_OUT_KEY, '1');
    else localStorage.removeItem(OPT_OUT_KEY);
  } catch {
    // ignorar
  }
};

let lastPath = '';

export const trackPageView = (path: string, lang: string) => {
  if (isTrackingDisabled() || path === lastPath) return;
  if (/^\/(crm|cmr)(\/|$)/i.test(path)) return;
  const referrer = lastPath ? '' : document.referrer; // a orixe só conta na primeira páxina da visita
  lastPath = path;
  try {
    fetch('/api/v1/analytics/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, referrer, lang }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // a analítica nunca debe romper a web
  }
};
