import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiErrorMessage, backendApi, BackendPhoto, BackendPhotoFolder, BasicAuth } from '../services/backendApi';

interface GalleryPickerProps {
  auth: BasicAuth;
  onPick: (photo: BackendPhoto) => void;
  onClose: () => void;
}

/** Selector de fotos da galería (para poñerlle imaxe a un prato/viño desde o móbil ou o ordenador). */
const GalleryPicker: React.FC<GalleryPickerProps> = ({ auth, onPick, onClose }) => {
  const [photos, setPhotos] = useState<BackendPhoto[]>([]);
  const [folders, setFolders] = useState<BackendPhotoFolder[]>([]);
  const [view, setView] = useState<'all' | 'none' | number>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([backendApi.admin.listPhotos(auth), backendApi.admin.listPhotoFolders(auth)])
      .then(([p, f]) => {
        if (cancelled) return;
        setPhotos(Array.isArray(p) ? p : []);
        setFolders(Array.isArray(f) ? f : []);
      })
      .catch((e) => {
        if (!cancelled) setError(apiErrorMessage(e, 'Non se puido cargar a galería.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [auth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const visible = useMemo(
    () => photos.filter((p) => (view === 'all' ? true : view === 'none' ? p.folderId == null : p.folderId === view)),
    [photos, view]
  );

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest transition-colors ${
      active ? 'border-[#4a5d23] bg-[#4a5d23] text-white' : 'border-gray-200 text-gray-500 hover:border-gray-400'
    }`;

  return createPortal(
    <div className="fixed inset-0 z-[160] flex items-end justify-center bg-black/70 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Elixir foto da galería" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
          <div className="text-sm font-bold uppercase tracking-widest text-gray-700">Elixir da galería</div>
          <button type="button" onClick={onClose} aria-label="Pechar" className="px-2 text-2xl leading-none text-gray-400 hover:text-black">×</button>
        </div>

        {folders.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-b border-gray-100 px-4 py-3">
            <button type="button" className={chip(view === 'all')} onClick={() => setView('all')}>Todas</button>
            <button type="button" className={chip(view === 'none')} onClick={() => setView('none')}>Sen carpeta</button>
            {folders.map((f) => (
              <button key={f.id} type="button" className={chip(view === f.id)} onClick={() => setView(f.id)}>{f.name}</button>
            ))}
          </div>
        )}

        <div className="overflow-y-auto p-3">
          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</div>}
          {isLoading ? (
            <div className="py-16 text-center text-sm italic text-gray-400">Cargando...</div>
          ) : visible.length === 0 ? (
            <div className="py-16 text-center text-sm italic text-gray-400">Non hai fotos aquí. Sube unhas cantas na pestana «Galería».</div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
              {visible.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid="picker-photo"
                  onClick={() => onPick(p)}
                  className="group relative aspect-square overflow-hidden bg-gray-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#8aa64a]"
                  aria-label={`Elixir ${p.filename}`}
                >
                  <img src={p.thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                  {p.isHidden && <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[10px] text-white">🚫</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default GalleryPicker;
