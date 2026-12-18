import React, { useCallback, useEffect, useState } from 'react';
import { apiErrorMessage, backendApi, BackendEventCategory, BasicAuth } from '../services/backendApi';

interface EventCategoriesAdminProps {
  auth: BasicAuth;
  /** Avisa ao CMR de que a lista cambiou (para refrescar o selector do formulario). */
  onChanged?: (categories: BackendEventCategory[]) => void;
}

type Draft = { name: string; nameEs: string; nameEn: string };
const EMPTY: Draft = { name: '', nameEs: '', nameEn: '' };

const EventCategoriesAdmin: React.FC<EventCategoriesAdminProps> = ({ auth, onChanged }) => {
  const [items, setItems] = useState<BackendEventCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [isSaving, setIsSaving] = useState(false);

  const apply = useCallback(
    (next: BackendEventCategory[]) => {
      setItems(next);
      onChanged?.(next);
    },
    [onChanged]
  );

  useEffect(() => {
    let cancelled = false;
    backendApi.admin
      .listEventCategories(auth)
      .then((list) => {
        if (!cancelled) apply(Array.isArray(list) ? list : []);
      })
      .catch((e) => {
        if (!cancelled) setError(apiErrorMessage(e, 'Non se puideron cargar as categorías.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth]);

  const startEdit = (c: BackendEventCategory) => {
    setEditingId(c.id);
    setDraft({ name: c.name, nameEs: c.nameEs ?? '', nameEn: c.nameEn ?? '' });
    setError('');
  };

  const startNew = () => {
    setEditingId('new');
    setDraft(EMPTY);
    setError('');
  };

  const cancel = () => {
    setEditingId(null);
    setDraft(EMPTY);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name: draft.name.trim(), nameEs: draft.nameEs.trim(), nameEn: draft.nameEn.trim() };
    if (!payload.name) {
      setError('O nome é obrigatorio.');
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      if (editingId === 'new') {
        const created = await backendApi.admin.createEventCategory(auth, payload);
        apply([...items, created]);
      } else if (typeof editingId === 'number') {
        const updated = await backendApi.admin.updateEventCategory(auth, editingId, payload);
        apply(items.map((c) => (c.id === editingId ? updated : c)));
      }
      cancel();
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido gardar a categoría.'));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async (c: BackendEventCategory) => {
    if (!window.confirm(`Borrar a categoría "${c.name}"?`)) return;
    setError('');
    try {
      await backendApi.admin.deleteEventCategory(auth, c.id);
      apply(items.filter((x) => x.id !== c.id));
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido borrar a categoría.'));
    }
  };

  const move = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const ids = items.map((c) => c.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setError('');
    try {
      apply(await backendApi.admin.reorderEventCategories(auth, ids));
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido cambiar a orde.'));
    }
  };

  return (
    <div className="mb-8 rounded-xl border border-gray-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-6 py-4 text-left"
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-gray-400">Categorías de eventos</div>
          <div className="text-sm text-gray-600">
            {isLoading ? 'Cargando...' : `${items.length} categorías · as que uses nos eventos aparecen como filtros na axenda`}
          </div>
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
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-testid="event-category">
                <div className="flex flex-col">
                  <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${c.name}`} className="text-xs leading-none text-gray-400 hover:text-black disabled:opacity-20">▲</button>
                  <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Baixar ${c.name}`} className="text-xs leading-none text-gray-400 hover:text-black disabled:opacity-20">▼</button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-gray-900">{c.name}</div>
                  {(c.nameEs || c.nameEn) && (
                    <div className="truncate text-[11px] text-gray-400">
                      {c.nameEs && <>ES: {c.nameEs}</>}
                      {c.nameEs && c.nameEn && ' · '}
                      {c.nameEn && <>EN: {c.nameEn}</>}
                    </div>
                  )}
                </div>
                <span className="text-[11px] text-gray-400">{c.eventCount} evento(s)</span>
                <button type="button" onClick={() => startEdit(c)} className="text-xs font-bold uppercase tracking-widest text-[#4a5d23]">Editar</button>
                <button
                  type="button"
                  onClick={() => remove(c)}
                  disabled={c.eventCount > 0}
                  title={c.eventCount > 0 ? 'Ten eventos: cámbialles a categoría para poder borrala' : 'Borrar'}
                  className="text-xs font-bold uppercase tracking-widest text-red-600 disabled:opacity-30"
                >
                  Borrar
                </button>
              </li>
            ))}
            {!isLoading && items.length === 0 && <li className="px-4 py-6 text-center text-sm italic text-gray-400">Non hai categorías.</li>}
          </ul>

          {editingId !== null ? (
            <form onSubmit={save} className="grid grid-cols-1 gap-3 rounded-lg border border-[#4a5d23]/30 bg-[#4a5d23]/5 p-4 md:grid-cols-3">
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Nome (galego) *
                <input
                  autoFocus
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  maxLength={100}
                  className="mt-1 w-full rounded border border-gray-200 p-2 text-sm font-normal normal-case tracking-normal text-black"
                />
              </label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Castelán (opcional)
                <input
                  value={draft.nameEs}
                  onChange={(e) => setDraft({ ...draft, nameEs: e.target.value })}
                  maxLength={100}
                  className="mt-1 w-full rounded border border-gray-200 p-2 text-sm font-normal normal-case tracking-normal text-black"
                />
              </label>
              <label className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Inglés (opcional)
                <input
                  value={draft.nameEn}
                  onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })}
                  maxLength={100}
                  className="mt-1 w-full rounded border border-gray-200 p-2 text-sm font-normal normal-case tracking-normal text-black"
                />
              </label>
              <div className="flex items-center gap-3 md:col-span-3">
                <button type="submit" disabled={isSaving} className="rounded bg-[#4a5d23] px-5 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-50">
                  {isSaving ? 'Gardando...' : 'Gardar'}
                </button>
                <button type="button" onClick={cancel} className="text-xs font-bold uppercase tracking-widest text-gray-500">Cancelar</button>
                {typeof editingId === 'number' && <span className="text-[11px] text-gray-400">Ao renomear, actualízanse tamén os eventos desta categoría.</span>}
                {editingId === 'new' && <span className="text-[11px] text-gray-400">Se deixas o castelán/inglés baleiro, úsase o nome en galego.</span>}
              </div>
            </form>
          ) : (
            <button type="button" onClick={startNew} className="rounded border border-[#4a5d23] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#4a5d23] hover:bg-[#4a5d23] hover:text-white transition-colors">
              + Nova categoría
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default EventCategoriesAdmin;
