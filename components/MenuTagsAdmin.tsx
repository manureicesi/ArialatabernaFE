import React, { useCallback, useEffect, useState } from 'react';
import { apiErrorMessage, backendApi, BackendAdminMenuCategoryNode, BasicAuth } from '../services/backendApi';

interface MenuTagsAdminProps {
  auth: BasicAuth;
  /** food = etiquetas da carta; wine = etiquetas dos viños. */
  group: 'food' | 'wine';
  /** Avisa ao CMR de que cambiaron as etiquetas (para refrescar o selector dos pratos/viños). */
  onChanged?: () => void;
}

const PARENT_NAMES: Record<MenuTagsAdminProps['group'], string[]> = { food: ['cocina', 'comida'], wine: ['adega', 'vino'] };
const DEFAULT_PARENT: Record<MenuTagsAdminProps['group'], string> = { food: 'cocina', wine: 'adega' };
const TITLE: Record<MenuTagsAdminProps['group'], string> = { food: 'Etiquetas da carta', wine: 'Etiquetas dos viños' };

type Draft = { name: string; nameEs: string; nameEn: string };
const EMPTY: Draft = { name: '', nameEs: '', nameEn: '' };

const MenuTagsAdmin: React.FC<MenuTagsAdminProps> = ({ auth, group, onChanged }) => {
  const [parentName, setParentName] = useState<string | null>(null);
  const [items, setItems] = useState<BackendAdminMenuCategoryNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    const tree = await backendApi.admin.listMenuCategories(auth);
    const parent = (tree || []).find((p) => PARENT_NAMES[group].includes(String(p.category).trim().toLowerCase()));
    setParentName(parent ? parent.category : null);
    setItems(
      (parent?.children || []).slice().sort((a, b) => Number(a.orden ?? 0) - Number(b.orden ?? 0) || Number(a.id ?? 0) - Number(b.id ?? 0))
    );
  }, [auth, group]);

  useEffect(() => {
    let cancelled = false;
    load()
      .catch((e) => {
        if (!cancelled) setError(apiErrorMessage(e, 'Non se puideron cargar as etiquetas.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const changed = async () => {
    await load();
    onChanged?.();
  };

  const cancel = () => {
    setEditingId(null);
    setDraft(EMPTY);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError('O nome é obrigatorio.');
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      if (editingId === 'new') {
        let parent = parentName;
        if (!parent) {
          parent = DEFAULT_PARENT[group];
          await backendApi.admin.createMenuCategory(auth, { category: parent, subcategory: null, orden: 0 });
        }
        if (items.some((i) => i.subcategory === name)) throw new Error('Xa existe unha etiqueta con ese nome.');
        const orden = items.reduce((m, i) => Math.max(m, Number(i.orden ?? 0)), 0) + 1;
        await backendApi.admin.createMenuCategory(auth, { category: parent, subcategory: name, orden });
        // O alta non garda traducións: engádense co id da nova etiqueta.
        if (draft.nameEs.trim() || draft.nameEn.trim()) {
          const tree = await backendApi.admin.listMenuCategories(auth);
          const p = tree.find((x) => x.category === parent);
          const created = p?.children.find((c) => c.subcategory === name);
          if (created?.id) await backendApi.admin.updateMenuCategory(auth, created.id, { nameEs: draft.nameEs, nameEn: draft.nameEn });
        }
      } else if (typeof editingId === 'number') {
        await backendApi.admin.updateMenuCategory(auth, editingId, { subcategory: name, nameEs: draft.nameEs.trim() || null, nameEn: draft.nameEn.trim() || null });
      }
      await changed();
      cancel();
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido gardar a etiqueta.'));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (c: BackendAdminMenuCategoryNode) => {
    if (!c.id || !window.confirm(`Borrar a etiqueta "${c.subcategory}"?`)) return;
    setError('');
    try {
      await backendApi.admin.deleteMenuCategory(auth, c.id);
      await changed();
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido borrar a etiqueta.'));
    }
  };

  const move = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const ids = items.map((c) => Number(c.id));
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setError('');
    try {
      await backendApi.admin.reorderMenuCategories(auth, ids);
      await changed();
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido cambiar a orde.'));
    }
  };

  const field = 'mt-1 w-full rounded border border-gray-200 p-2 text-sm font-normal normal-case tracking-normal text-black';

  return (
    <div className="rounded-xl border border-gray-200 bg-white" data-testid={`menu-tags-${group}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between px-6 py-4 text-left">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-gray-400">{TITLE[group]}</div>
          <div className="text-sm text-gray-600">{isLoading ? 'Cargando...' : `${items.length} etiquetas · nome, tradución e orde na web`}</div>
        </div>
        <span className="text-gray-400">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-gray-100 px-6 pb-6 pt-4">
          {error && (
            <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} className="text-xs font-bold uppercase text-red-500">✕</button>
            </div>
          )}

          <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200">
            {items.map((c, i) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid="menu-tag">
                <div className="flex flex-col">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${c.subcategory}`} className="text-xs leading-none text-gray-400 hover:text-black disabled:opacity-20">▲</button>
                  <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Baixar ${c.subcategory}`} className="text-xs leading-none text-gray-400 hover:text-black disabled:opacity-20">▼</button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-gray-900">{c.subcategory}</div>
                  {(c.nameEs || c.nameEn) && (
                    <div className="truncate text-[11px] text-gray-400">
                      {c.nameEs && <>ES: {c.nameEs}</>}
                      {c.nameEs && c.nameEn && ' · '}
                      {c.nameEn && <>EN: {c.nameEn}</>}
                    </div>
                  )}
                </div>
                <span className="text-[11px] text-gray-400">{c.itemCount ?? 0} {group === 'wine' ? 'viño(s)' : 'prato(s)'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(Number(c.id));
                    setDraft({ name: c.subcategory ?? '', nameEs: c.nameEs ?? '', nameEn: c.nameEn ?? '' });
                    setError('');
                  }}
                  className="text-xs font-bold uppercase tracking-widest text-[#4a5d23]"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => remove(c)}
                  disabled={(c.itemCount ?? 0) > 0}
                  title={(c.itemCount ?? 0) > 0 ? 'Hai produtos con esta etiqueta: cámbiaselles para poder borrala' : 'Borrar'}
                  className="text-xs font-bold uppercase tracking-widest text-red-600 disabled:opacity-30"
                >
                  Borrar
                </button>
              </li>
            ))}
            {!isLoading && items.length === 0 && <li className="px-4 py-6 text-center text-sm italic text-gray-400">Non hai etiquetas.</li>}
          </ul>

          {editingId !== null ? (
            <form onSubmit={save} className="grid grid-cols-1 gap-3 rounded-lg border border-[#4a5d23]/30 bg-[#4a5d23]/5 p-4 md:grid-cols-3">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Nome (galego) *
                <input autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={150} className={field} />
              </label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Castelán (opcional)
                <input value={draft.nameEs} onChange={(e) => setDraft({ ...draft, nameEs: e.target.value })} maxLength={150} className={field} />
              </label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Inglés (opcional)
                <input value={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} maxLength={150} className={field} />
              </label>
              <div className="flex flex-wrap items-center gap-3 md:col-span-3">
                <button type="submit" disabled={isSaving} className="rounded bg-[#4a5d23] px-5 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-50">
                  {isSaving ? 'Gardando...' : 'Gardar'}
                </button>
                <button type="button" onClick={cancel} className="text-xs font-bold uppercase tracking-widest text-gray-500">Cancelar</button>
                <span className="text-[11px] text-gray-400">
                  {typeof editingId === 'number' ? 'Ao renomear, actualízanse tamén os produtos desta etiqueta. ' : ''}
                  Se deixas un idioma baleiro, móstrase o nome en galego.
                </span>
              </div>
            </form>
          ) : (
            <button type="button" onClick={() => { setEditingId('new'); setDraft(EMPTY); setError(''); }} className="rounded border border-[#4a5d23] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#4a5d23] transition-colors hover:bg-[#4a5d23] hover:text-white">
              + Nova etiqueta
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default MenuTagsAdmin;
