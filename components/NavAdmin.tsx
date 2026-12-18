import React, { useEffect, useState } from 'react';
import { apiErrorMessage, backendApi, BackendNavItem, BasicAuth } from '../services/backendApi';
import { NAV_SECTIONS, useNav } from '../i18n/NavConfig';
import { translations } from '../i18n/translations';

interface NavAdminProps {
  auth: BasicAuth;
}

type Row = { key: string; visible: boolean; labelGl: string; labelEs: string; labelEn: string };

const defaultName = (key: string, lang: 'gl' | 'es' | 'en') => (translations[lang].nav as Record<string, string>)[key] ?? key;

const toRows = (list: BackendNavItem[]): Row[] => {
  const known = new Set(NAV_SECTIONS.map((n) => n.key));
  const ordered = [...list.filter((i) => known.has(i.key)), ...NAV_SECTIONS.filter((n) => !list.some((i) => i.key === n.key)).map((n) => ({ key: n.key } as BackendNavItem))];
  return ordered.map((i) => ({ key: i.key, visible: i.visible !== false, labelGl: i.labelGl ?? '', labelEs: i.labelEs ?? '', labelEn: i.labelEn ?? '' }));
};

const NavAdmin: React.FC<NavAdminProps> = ({ auth }) => {
  const nav = useNav();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    backendApi.admin
      .listNav(auth)
      .then((list) => {
        if (!cancelled) setRows(toRows(Array.isArray(list) ? list : []));
      })
      .catch((e) => {
        if (!cancelled) {
          setRows(toRows([]));
          setError(apiErrorMessage(e, 'Non se puido cargar o menú.'));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [auth]);

  const edit = (index: number, patch: Partial<Row>) => {
    setRows((r) => r.map((x, i) => (i === index ? { ...x, ...patch } : x)));
    setDirty(true);
    setNotice('');
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;
    setRows((r) => {
      const next = r.slice();
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setDirty(true);
    setNotice('');
  };

  const save = async () => {
    setIsSaving(true);
    setError('');
    try {
      const saved = await backendApi.admin.updateNav(
        auth,
        rows.map((r) => ({ key: r.key, visible: r.visible, labelGl: r.labelGl.trim() || null, labelEs: r.labelEs.trim() || null, labelEn: r.labelEn.trim() || null }))
      );
      setRows(toRows(saved));
      setDirty(false);
      setNotice('Menú gardado.');
      nav.refresh();
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido gardar o menú.'));
    } finally {
      setIsSaving(false);
    }
  };

  const field = 'mt-1 w-full rounded border border-gray-200 p-2 text-sm font-normal normal-case tracking-normal text-black placeholder-gray-300';

  return (
    <div className="mb-8 rounded-xl border border-gray-200 bg-white" data-testid="nav-admin">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between px-6 py-4 text-left">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-gray-400">Menú da web</div>
          <div className="text-sm text-gray-600">Orde e nome de cada entrada do menú, por idioma</div>
        </div>
        <span className="text-gray-400">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-gray-100 px-6 pb-6 pt-4">
          <p className="text-[12px] text-gray-500">
            Desmarca «Visible» para ocultar unha sección da web (o menú, o pé e a súa páxina). Deixa un nome baleiro para usar o de sempre. Se un idioma queda baleiro, móstrase o nome en galego; se tampouco hai galego, o texto orixinal da web.
          </p>
          {error && (
            <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} className="text-xs font-bold uppercase text-red-500">✕</button>
            </div>
          )}
          {notice && <div className="rounded-lg border border-[#4a5d23]/30 bg-[#4a5d23]/10 px-4 py-2 text-sm text-[#4a5d23]" role="status">{notice}</div>}

          {isLoading ? (
            <div className="text-sm italic text-gray-400">Cargando...</div>
          ) : (
            <ul className="space-y-3">
              {rows.map((r, i) => (
                <li key={r.key} className="rounded-lg border border-gray-200 p-3" data-testid="nav-row" data-key={r.key}>
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col pt-1">
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${defaultName(r.key, 'gl')}`} className="text-xs leading-none text-gray-400 hover:text-black disabled:opacity-20">▲</button>
                      <button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Baixar ${defaultName(r.key, 'gl')}`} className="text-xs leading-none text-gray-400 hover:text-black disabled:opacity-20">▼</button>
                    </div>
                    <div className={`grid flex-1 grid-cols-1 gap-3 md:grid-cols-3 ${r.visible ? '' : 'opacity-50'}`}>
                      {(['gl', 'es', 'en'] as const).map((lang) => {
                        const prop = (lang === 'gl' ? 'labelGl' : lang === 'es' ? 'labelEs' : 'labelEn') as 'labelGl' | 'labelEs' | 'labelEn';
                        return (
                          <label key={lang} className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                            {lang === 'gl' ? 'Galego' : lang === 'es' ? 'Castelán' : 'Inglés'}
                            <input
                              aria-label={`${defaultName(r.key, 'gl')} (${lang})`}
                              data-lang={lang}
                              value={r[prop]}
                              onChange={(e) => edit(i, { [prop]: e.target.value } as Partial<Row>)}
                              placeholder={defaultName(r.key, lang)}
                              maxLength={60}
                              className={field}
                            />
                          </label>
                        );
                      })}
                    </div>
                    {r.key === 'home' ? (
                      <span className="w-24 pt-1 text-right text-[10px] font-bold uppercase tracking-widest text-gray-300">Sempre visible</span>
                    ) : (
                      <label className="flex w-24 shrink-0 cursor-pointer items-center justify-end gap-2 pt-1 text-[10px] font-bold uppercase tracking-widest text-gray-500">
                        <input type="checkbox" data-testid="nav-visible" checked={r.visible} onChange={(e) => edit(i, { visible: e.target.checked })} className="h-4 w-4 accent-[#4a5d23]" />
                        Visible
                      </label>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-3">
            <button type="button" onClick={save} disabled={isSaving || !dirty} className="rounded bg-[#4a5d23] px-5 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-40">
              {isSaving ? 'Gardando...' : 'Gardar menú'}
            </button>
            {dirty && <span className="text-[11px] text-gray-400">Hai cambios sen gardar.</span>}
          </div>
        </div>
      )}
    </div>
  );
};

export default NavAdmin;
