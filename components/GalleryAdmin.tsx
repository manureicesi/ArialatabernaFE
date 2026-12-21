import { createPortal } from 'react-dom';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiErrorMessage, backendApi, BackendPhoto, BackendPhotoFolder, BasicAuth } from '../services/backendApi';
import { ACCEPTED_IMAGE_TYPES, formatBytes, isImageFile, prepareImageForUpload } from '../services/imageUpload';
import JustifiedGrid from './JustifiedGrid';

interface GalleryAdminProps {
  auth: BasicAuth;
}

type View = 'all' | 'none' | number;
type UploadItem = { key: number; name: string; status: 'pending' | 'uploading' | 'done' | 'error'; error?: string };

const DRAG_TYPE = 'application/x-ariala-photos';
const MOSS = '#4a5d23';

const absoluteUrl = (path: string): string => `${window.location.origin}${path}`;

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
};

const GalleryAdmin: React.FC<GalleryAdminProps> = ({ auth }) => {
  const [photos, setPhotos] = useState<BackendPhoto[]>([]);
  const [folders, setFolders] = useState<BackendPhotoFolder[]>([]);
  const [view, setView] = useState<View>('all');
  const [selection, setSelection] = useState<Set<number>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const uploadSeq = useRef(0);
  const isUploading = uploads.some((u) => u.status === 'pending' || u.status === 'uploading');
  const fileInput = useRef<HTMLInputElement | null>(null);

  const [draggedIds, setDraggedIds] = useState<number[]>([]);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [isFileDrag, setIsFileDrag] = useState(false);

  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [previewId, setPreviewId] = useState<number | null>(null);
  const [copied, setCopied] = useState('');
  const [uploadHidden, setUploadHidden] = useState(false);
  const [siteIcon, setSiteIcon] = useState('');

  useEffect(() => {
    backendApi.admin.listConfig(auth).then((rows) => setSiteIcon(String(rows.find((r) => r.key === 'icono-web')?.value ?? ''))).catch(() => {});
  }, [auth]);

  const setVisibility = async (ids: number[], hidden: boolean) => {
    setError('');
    try {
      await backendApi.admin.setPhotosVisibility(auth, ids, hidden);
      setPhotos((prev) => prev.map((p) => (ids.includes(p.id) ? { ...p, isHidden: hidden } : p)));
      flash(hidden ? 'Fotos agochadas da galería pública' : 'Fotos visibles na galería pública');
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido cambiar a visibilidade.'));
    }
  };

  const useAsSiteIcon = async (photo: BackendPhoto) => {
    setError('');
    try {
      await backendApi.admin.setConfig(auth, 'icono-web', photo.uid);
      setSiteIcon(photo.uid);
      flash('Icona da web actualizada');
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido gardar a icona.'));
    }
  };

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? '' : cur)), 2500);
  };

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [p, f] = await Promise.all([backendApi.admin.listPhotos(auth), backendApi.admin.listPhotoFolders(auth)]);
      setPhotos(Array.isArray(p) ? p : []);
      setFolders(Array.isArray(f) ? f : []);
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puideron cargar as fotos.'));
    } finally {
      setIsLoading(false);
    }
  }, [auth]);

  useEffect(() => {
    load();
  }, [load]);

  // --- derivados ---
  const countsByFolder = useMemo(() => {
    const m = new Map<number | null, number>();
    photos.forEach((p) => m.set(p.folderId, (m.get(p.folderId) ?? 0) + 1));
    return m;
  }, [photos]);

  const visible = useMemo(() => {
    if (view === 'all') return photos;
    if (view === 'none') return photos.filter((p) => p.folderId === null);
    return photos.filter((p) => p.folderId === view);
  }, [photos, view]);

  const covers = useMemo(() => photos.filter((p) => p.isCover).sort((a, b) => a.coverOrder - b.coverOrder), [photos]);
  const preview = previewId !== null ? photos.find((p) => p.id === previewId) ?? null : null;
  const previewIndex = preview ? visible.findIndex((p) => p.id === preview.id) : -1;

  const folderName = (id: number | null) => (id === null ? 'Sen carpeta' : folders.find((f) => f.id === id)?.name ?? '—');
  const currentFolderId: number | null = typeof view === 'number' ? view : null;

  // --- selección ---
  const toggleSelect = (id: number) =>
    setSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const clearSelection = () => setSelection(new Set());

  // Se desaparecen fotos (borrado/cambio de carpeta), limpar a selección das que xa non están visibles.
  useEffect(() => {
    setSelection((prev) => {
      const ids = new Set(visible.map((p) => p.id));
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [visible]);

  // --- subida ---
  const uploadFiles = useCallback(
    async (files: File[], folderId: number | null, hidden = false) => {
      const images = files.filter(isImageFile);
      const skipped = files.length - images.length;
      if (skipped > 0) setError(`${skipped} ficheiro(s) ignorados: só se aceptan imaxes JPG, PNG, WebP ou GIF.`);
      if (!images.length) return;

      const items: UploadItem[] = images.map((f) => ({ key: ++uploadSeq.current, name: f.name, status: 'pending' }));
      setUploads((prev) => [...prev, ...items]);

      const patch = (key: number, change: Partial<UploadItem>) =>
        setUploads((prev) => prev.map((u) => (u.key === key ? { ...u, ...change } : u)));

      for (let i = 0; i < images.length; i++) {
        const key = items[i].key;
        patch(key, { status: 'uploading' });
        try {
          const { blob, filename } = await prepareImageForUpload(images[i]);
          const photo = await backendApi.admin.uploadPhoto(auth, blob, filename, folderId, hidden);
          setPhotos((prev) => [photo, ...prev]);
          patch(key, { status: 'done' });
        } catch (e) {
          patch(key, { status: 'error', error: apiErrorMessage(e, 'Erro ao subir') });
        }
      }
      // Os subidos con éxito retíranse da lista aos poucos segundos; os erros quedan.
      window.setTimeout(() => setUploads((prev) => prev.filter((u) => u.status !== 'done')), 3000);
    },
    [auth]
  );

  const onFilesChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length) uploadFiles(files, currentFolderId, uploadHidden);
  };

  // --- mover / borrar / portadas ---
  const movePhotos = async (ids: number[], folderId: number | null) => {
    const moving = ids.filter((id) => photos.find((p) => p.id === id)?.folderId !== folderId);
    if (!moving.length) return;
    setError('');
    try {
      await backendApi.admin.movePhotos(auth, moving, folderId);
      setPhotos((prev) => prev.map((p) => (moving.includes(p.id) ? { ...p, folderId } : p)));
      flash(`${moving.length} foto(s) movidas a "${folderName(folderId)}"`);
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puideron mover as fotos.'));
    }
  };

  const deletePhotos = async (ids: number[]) => {
    if (!ids.length) return;
    if (!window.confirm(`Borrar ${ids.length} foto(s)? Non se pode desfacer.`)) return;
    setError('');
    try {
      await backendApi.admin.deletePhotos(auth, ids);
      setPhotos((prev) => prev.filter((p) => !ids.includes(p.id)));
      setSelection(new Set());
      if (previewId !== null && ids.includes(previewId)) setPreviewId(null);
      flash('Fotos borradas');
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puideron borrar as fotos.'));
    }
  };

  const applyCovers = async (ids: number[]) => {
    setError('');
    try {
      const result = await backendApi.admin.setCovers(auth, ids);
      const order = new Map(result.map((p) => [p.id, p.coverOrder]));
      setPhotos((prev) => prev.map((p) => (order.has(p.id) ? { ...p, isCover: true, coverOrder: order.get(p.id) as number } : { ...p, isCover: false, coverOrder: 0 })));
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puideron actualizar as portadas.'));
    }
  };

  const toggleCover = (photo: BackendPhoto) =>
    applyCovers(photo.isCover ? covers.filter((c) => c.id !== photo.id).map((c) => c.id) : [...covers.map((c) => c.id), photo.id]);

  const moveCover = (index: number, delta: number) => {
    const ids = covers.map((c) => c.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    applyCovers(ids);
  };

  // --- carpetas ---
  const createFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    setError('');
    try {
      const folder = await backendApi.admin.createPhotoFolder(auth, name, true);
      setFolders((prev) => [...prev, folder]);
      setNewFolderName('');
      setShowNewFolder(false);
      setView(folder.id);
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido crear a carpeta.'));
    }
  };

  const renameFolder = async (folder: BackendPhotoFolder) => {
    const name = window.prompt('Novo nome da carpeta:', folder.name)?.trim();
    if (!name || name === folder.name) return;
    setError('');
    try {
      const updated = await backendApi.admin.updatePhotoFolder(auth, folder.id, { name });
      setFolders((prev) => prev.map((f) => (f.id === folder.id ? { ...f, name: updated.name } : f)));
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido renomear a carpeta.'));
    }
  };

  const toggleFolderPublic = async (folder: BackendPhotoFolder) => {
    setError('');
    try {
      const updated = await backendApi.admin.updatePhotoFolder(auth, folder.id, { isPublic: !folder.isPublic });
      setFolders((prev) => prev.map((f) => (f.id === folder.id ? { ...f, isPublic: updated.isPublic } : f)));
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido cambiar a visibilidade.'));
    }
  };

  // Carpeta que se abre por defecto na galería pública (só unha; sen ela abre "Todas").
  const toggleFolderDefault = async (folder: BackendPhotoFolder) => {
    setError('');
    try {
      const updated = await backendApi.admin.updatePhotoFolder(auth, folder.id, { isDefault: !folder.isDefault });
      setFolders((prev) => prev.map((f) => ({ ...f, isDefault: f.id === folder.id ? !!updated.isDefault : updated.isDefault ? false : f.isDefault })));
      setNotice(updated.isDefault ? `"${folder.name}" abrirase por defecto na galería.` : 'A galería abrirá en "Todas as fotos".');
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido cambiar a carpeta por defecto.'));
    }
  };

  const deleteFolder = async (folder: BackendPhotoFolder) => {
    const n = countsByFolder.get(folder.id) ?? 0;
    const extra = n ? ` As ${n} foto(s) non se borran: pasan a "Sen carpeta".` : '';
    if (!window.confirm(`Borrar a carpeta "${folder.name}"?${extra}`)) return;
    setError('');
    try {
      await backendApi.admin.deletePhotoFolder(auth, folder.id);
      setFolders((prev) => prev.filter((f) => f.id !== folder.id));
      setPhotos((prev) => prev.map((p) => (p.folderId === folder.id ? { ...p, folderId: null } : p)));
      if (view === folder.id) setView('all');
    } catch (err) {
      setError(apiErrorMessage(err, 'Non se puido borrar a carpeta.'));
    }
  };

  // --- arrastrar e soltar ---
  const onPhotoDragStart = (e: React.DragEvent, id: number) => {
    const ids = selection.has(id) ? [...selection] : [id];
    setDraggedIds(ids);
    e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(ids));
    e.dataTransfer.effectAllowed = 'move';
  };
  const onPhotoDragEnd = () => {
    setDraggedIds([]);
    setDropTarget(null);
  };

  const readDraggedIds = (e: React.DragEvent): number[] | null => {
    const raw = e.dataTransfer.getData(DRAG_TYPE);
    if (!raw) return null;
    try {
      const ids = JSON.parse(raw);
      return Array.isArray(ids) ? ids.filter((x) => typeof x === 'number') : null;
    } catch {
      return null;
    }
  };

  const hasPhotoDrag = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes(DRAG_TYPE);

  const folderDropProps = (target: number | null, key: string) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!hasPhotoDrag(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDropTarget(key);
    },
    onDragLeave: () => setDropTarget((cur) => (cur === key ? null : cur)),
    onDrop: (e: React.DragEvent) => {
      const ids = readDraggedIds(e);
      setDropTarget(null);
      setDraggedIds([]);
      if (!ids) return;
      e.preventDefault();
      movePhotos(ids, target);
    },
  });

  const mainDropProps = {
    onDragOver: (e: React.DragEvent) => {
      if (Array.from(e.dataTransfer.types).includes('Files')) {
        e.preventDefault();
        setIsFileDrag(true);
      }
    },
    onDragLeave: (e: React.DragEvent) => {
      if (e.currentTarget === e.target) setIsFileDrag(false);
    },
    onDrop: (e: React.DragEvent) => {
      setIsFileDrag(false);
      const files = Array.from(e.dataTransfer.files ?? []);
      if (!files.length) return;
      e.preventDefault();
      uploadFiles(files, currentFolderId, uploadHidden);
    },
  };

  // --- visor de detalle: teclado ---
  useEffect(() => {
    if (previewId === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewId(null);
      if (e.key === 'ArrowRight' && previewIndex >= 0 && previewIndex < visible.length - 1) setPreviewId(visible[previewIndex + 1].id);
      if (e.key === 'ArrowLeft' && previewIndex > 0) setPreviewId(visible[previewIndex - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewId, previewIndex, visible]);

  const copyLink = async (key: string, text: string) => {
    const ok = await copyText(text);
    setCopied(ok ? key : '');
    if (ok) window.setTimeout(() => setCopied((cur) => (cur === key ? '' : cur)), 1800);
    else setError('Non se puido copiar. Selecciona a ligazón e copia con Ctrl+C.');
  };

  // --- UI ---
  const sidebarItem = (opts: { key: string; label: string; count: number; active: boolean; onClick: () => void; drop?: ReturnType<typeof folderDropProps>; extra?: React.ReactNode }) => (
    <div
      key={opts.key}
      {...(opts.drop ?? {})}
      className={`group flex items-center gap-2 rounded-lg px-3 py-2 text-sm cursor-pointer transition-colors border ${
        dropTarget === opts.key
          ? 'bg-[#4a5d23]/15 border-[#4a5d23] ring-2 ring-[#4a5d23]/30'
          : opts.active
          ? 'bg-[#4a5d23]/10 border-[#4a5d23]/30 text-[#4a5d23] font-bold'
          : 'border-transparent text-gray-700 hover:bg-gray-100'
      }`}
      onClick={opts.onClick}
      data-testid={`folder-${opts.key}`}
    >
      <span className="truncate flex-1">{opts.label}</span>
      {opts.extra}
      <span className="text-[11px] text-gray-400 tabular-nums">{opts.count}</span>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Portadas */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <div className="text-xs uppercase tracking-widest font-bold text-gray-400">Portadas da web</div>
            <p className="text-sm text-gray-600 mt-1">
              {covers.length === 0
                ? 'Sen portadas: a portada de inicio usa a imaxe por defecto. Abre unha foto e preme "Usar como portada".'
                : covers.length === 1
                ? 'Esta foto é a portada de inicio.'
                : `${covers.length} fotos rotan automaticamente como portada de inicio, na orde que ves.`}
            </p>
          </div>
        </div>
        {covers.length > 0 && (
          <div className="flex gap-3 overflow-x-auto pb-1" data-testid="covers">
            {covers.map((c, i) => (
              <div key={c.id} className="relative shrink-0 w-40 group">
                <img src={c.thumbUrl} alt="" className="h-24 w-40 object-cover rounded-lg border border-gray-200" />
                <span className="absolute top-1 left-1 rounded bg-black/70 px-1.5 text-[10px] font-bold text-white">{i + 1}</span>
                <div className="absolute inset-x-0 bottom-0 flex justify-between rounded-b-lg bg-black/55 px-1 py-0.5 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <button type="button" disabled={i === 0} onClick={() => moveCover(i, -1)} className="px-1.5 disabled:opacity-30" aria-label="Mover cara atrás">←</button>
                  <button type="button" onClick={() => toggleCover(c)} className="px-1.5 text-[11px] font-bold uppercase" aria-label="Quitar das portadas">Quitar</button>
                  <button type="button" disabled={i === covers.length - 1} onClick={() => moveCover(i, 1)} className="px-1.5 disabled:opacity-30" aria-label="Mover cara adiante">→</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg flex items-center justify-between" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-red-500 font-bold text-xs uppercase">✕</button>
        </div>
      )}
      {notice && <div className="bg-[#4a5d23]/10 border border-[#4a5d23]/30 text-[#4a5d23] text-sm px-4 py-2 rounded-lg" role="status">{notice}</div>}

      <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] gap-6 items-start">
        {/* Carpetas */}
        <aside className="bg-white rounded-xl border border-gray-200 p-3 md:sticky md:top-4">
          <div className="flex items-center justify-between px-2 pb-2">
            <div className="text-xs uppercase tracking-widest font-bold text-gray-400">Carpetas</div>
            <button type="button" onClick={() => setShowNewFolder((v) => !v)} className="text-xs font-bold uppercase tracking-widest" style={{ color: MOSS }}>
              + Nova
            </button>
          </div>

          {showNewFolder && (
            <form onSubmit={createFolder} className="flex gap-2 px-1 pb-3">
              <input
                autoFocus
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nome da carpeta"
                maxLength={120}
                className="min-w-0 flex-1 border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-black"
              />
              <button type="submit" className="rounded-lg bg-[#4a5d23] px-3 text-xs font-bold uppercase tracking-widest text-white">Crear</button>
            </form>
          )}

          <div className="space-y-0.5">
            {sidebarItem({ key: 'all', label: 'Todas as fotos', count: photos.length, active: view === 'all', onClick: () => setView('all') })}
            {sidebarItem({
              key: 'none',
              label: 'Sen carpeta',
              count: countsByFolder.get(null) ?? 0,
              active: view === 'none',
              onClick: () => setView('none'),
              drop: folderDropProps(null, 'none'),
            })}
            {folders.map((f) =>
              sidebarItem({
                key: String(f.id),
                label: f.name,
                count: countsByFolder.get(f.id) ?? 0,
                active: view === f.id,
                onClick: () => setView(f.id),
                drop: folderDropProps(f.id, String(f.id)),
                extra: (
                  <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => toggleFolderDefault(f)}
                      title={f.isDefault ? 'Carpeta por defecto da galería (clic para quitar)' : 'Abrir esta carpeta por defecto na galería'}
                      aria-label={f.isDefault ? 'Quitar carpeta por defecto' : 'Poñer como carpeta por defecto'}
                      aria-pressed={!!f.isDefault}
                      data-testid={`folder-default-${f.id}`}
                      className={`px-1 text-sm ${f.isDefault ? 'text-amber-500' : 'text-gray-400 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100'}`}
                    >
                      {f.isDefault ? '★' : '☆'}
                    </button>
                    <span className="flex items-center gap-1 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button type="button" onClick={() => toggleFolderPublic(f)} title={f.isPublic ? 'Visible na galería pública (clic para ocultar)' : 'Oculta na galería pública (clic para amosar)'} aria-label="Cambiar visibilidade" className="px-1 text-xs">
                      {f.isPublic ? '👁' : '🚫'}
                    </button>
                    <button type="button" onClick={() => renameFolder(f)} title="Renomear" aria-label="Renomear carpeta" className="px-1 text-xs">✎</button>
                    <button type="button" onClick={() => deleteFolder(f)} title="Borrar carpeta" aria-label="Borrar carpeta" className="px-1 text-xs">🗑</button>
                    </span>
                  </span>
                ),
              })
            )}
          </div>
          <p className="px-2 pt-3 text-[11px] text-gray-400">★ = carpeta que se abre por defecto na galería pública (sen ela, abre «Todas»).</p>
          {folders.some((f) => !f.isPublic) && (
            <p className="px-2 pt-3 text-[11px] text-gray-400">🚫 = carpeta oculta: as súas fotos non saen na galería pública.</p>
          )}
          <p className="px-2 pt-3 text-[11px] text-gray-400">Arrastra fotos ata unha carpeta para movelas.</p>
        </aside>

        {/* Fotos */}
        <section
          {...mainDropProps}
          className={`relative bg-white rounded-xl border p-4 min-h-[420px] transition-colors ${isFileDrag ? 'border-[#4a5d23] bg-[#4a5d23]/5' : 'border-gray-200'}`}
          data-testid="photo-area"
        >
          {isFileDrag && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-[#4a5d23] bg-white/80">
              <p className="font-bold text-[#4a5d23]">Solta as fotos para subilas a "{folderName(currentFolderId)}"</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 mb-4">
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="rounded-lg bg-[#4a5d23] px-4 py-2 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#5b722d] transition-colors"
            >
              Subir fotos
            </button>
            <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
              <input type="checkbox" checked={uploadHidden} onChange={(e) => setUploadHidden(e.target.checked)} data-testid="upload-hidden" />
              Subir agochadas (non amosar na galería pública)
            </label>
            <input ref={fileInput} type="file" accept={ACCEPTED_IMAGE_TYPES} multiple className="hidden" onChange={onFilesChosen} data-testid="file-input" />
            <span className="text-xs text-gray-400">
              ou arrastra ficheiros aquí · destino: <strong className="text-gray-600">{folderName(currentFolderId)}</strong>
            </span>
            <span className="ml-auto text-xs text-gray-400">{visible.length} foto(s)</span>
          </div>

          {uploads.length > 0 && (
            <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs space-y-1" aria-live="polite">
              <div className="flex items-center justify-between font-bold text-gray-600">
                <span>
                  {isUploading
                    ? `Subindo ${uploads.filter((u) => u.status === 'done' || u.status === 'error').length + 1} de ${uploads.length}...`
                    : 'Subida completada'}
                </span>
                {!isUploading && (
                  <button type="button" onClick={() => setUploads([])} className="text-gray-400 hover:text-black uppercase tracking-widest">Pechar</button>
                )}
              </div>
              {uploads.map((u) => (
                <div key={u.key} className="flex items-center gap-2">
                  <span className={u.status === 'error' ? 'text-red-600' : u.status === 'done' ? 'text-[#4a5d23]' : 'text-gray-400'}>
                    {u.status === 'done' ? '✓' : u.status === 'error' ? '✕' : u.status === 'uploading' ? '…' : '·'}
                  </span>
                  <span className="truncate text-gray-700">{u.name}</span>
                  {u.error && <span className="text-red-600">— {u.error}</span>}
                </div>
              ))}
            </div>
          )}

          {selection.size > 0 && (
            <div className="sticky top-2 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-black px-4 py-2.5 text-white shadow-lg" data-testid="selection-bar">
              <span className="text-xs font-bold uppercase tracking-widest">{selection.size} seleccionada(s)</span>
              <select
                aria-label="Mover a carpeta"
                value=""
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === '') return;
                  movePhotos([...selection], v === 'none' ? null : Number(v));
                  clearSelection();
                }}
                className="rounded bg-white/10 px-2 py-1 text-xs text-white"
              >
                <option value="" className="text-black">Mover a…</option>
                <option value="none" className="text-black">Sen carpeta</option>
                {folders.map((f) => <option key={f.id} value={f.id} className="text-black">{f.name}</option>)}
              </select>
              <button type="button" onClick={() => { setVisibility([...selection], true); clearSelection(); }} className="text-xs font-bold uppercase tracking-widest text-white/80 hover:text-white" data-testid="bulk-hide">Agochar</button>
              <button type="button" onClick={() => { setVisibility([...selection], false); clearSelection(); }} className="text-xs font-bold uppercase tracking-widest text-white/80 hover:text-white" data-testid="bulk-show">Amosar</button>
              <button type="button" onClick={() => deletePhotos([...selection])} className="text-xs font-bold uppercase tracking-widest text-red-300 hover:text-red-200">Borrar</button>
              <button type="button" onClick={clearSelection} className="ml-auto text-xs uppercase tracking-widest text-white/60 hover:text-white">Limpar</button>
            </div>
          )}

          {isLoading ? (
            <div className="py-24 text-center text-gray-400 italic">Cargando fotos...</div>
          ) : visible.length === 0 ? (
            <div className="rounded-lg border border-dashed border-gray-300 py-20 text-center text-gray-400">
              <p className="font-bold text-gray-500">Non hai fotos {view === 'all' ? 'aínda' : 'nesta carpeta'}.</p>
              <p className="text-sm mt-1">Preme "Subir fotos" ou arrastra ficheiros ata aquí.</p>
            </div>
          ) : (
            <JustifiedGrid
              items={visible}
              targetHeight={170}
              mobileTargetHeight={110}
              gap={5}
              renderItem={(photo, size) => {
                const selected = selection.has(photo.id);
                return (
                  <div
                    draggable
                    onDragStart={(e) => onPhotoDragStart(e, photo.id)}
                    onDragEnd={onPhotoDragEnd}
                    onClick={(e) => {
                      if (e.ctrlKey || e.metaKey || e.shiftKey) toggleSelect(photo.id);
                      else setPreviewId(photo.id);
                    }}
                    className={`group relative cursor-pointer overflow-hidden bg-gray-200 transition-opacity ${draggedIds.includes(photo.id) ? 'opacity-40' : ''} ${selected ? 'ring-4 ring-[#4a5d23] ring-inset' : ''}`}
                    style={{ width: size.width, height: size.height }}
                    data-testid="photo-tile"
                    data-photo-id={photo.id}
                    title={photo.filename}
                  >
                    <img src={photo.thumbUrl} alt={photo.filename} draggable={false} loading="lazy" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      aria-label={selected ? 'Quitar da selección' : 'Seleccionar'}
                      aria-pressed={selected}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelect(photo.id);
                      }}
                      className={`absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold transition-opacity ${
                        selected ? 'border-[#4a5d23] bg-[#4a5d23] text-white opacity-100' : 'border-white bg-black/30 text-transparent opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      ✓
                    </button>
                    {photo.isHidden && (
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white" title="Non se amosa na galería pública" data-testid="hidden-badge">🚫 oculta</span>
                    )}
                    {photo.uid === siteIcon && (
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-black" title="Icona da web">🌐</span>
                    )}
                    {photo.isCover && (
                      <span className="absolute right-1.5 top-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-black" title="Portada">★ {photo.coverOrder}</span>
                    )}
                  </div>
                );
              }}
            />
          )}
        </section>
      </div>

      {/* Detalle da foto */}
      {preview && createPortal(
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-3 md:p-8" role="dialog" aria-modal="true" aria-label="Detalle da foto">
          <div className="absolute inset-0 bg-black/80" onClick={() => setPreviewId(null)} />
          <div className="relative flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl md:flex-row">
            <div className="relative flex min-h-[260px] flex-1 items-center justify-center bg-black">
              <img src={preview.url} alt={preview.filename} className="max-h-[80vh] max-w-full object-contain" />
              {previewIndex > 0 && (
                <button type="button" onClick={() => setPreviewId(visible[previewIndex - 1].id)} aria-label="Foto anterior" className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/15 text-2xl text-white hover:bg-white/30">‹</button>
              )}
              {previewIndex >= 0 && previewIndex < visible.length - 1 && (
                <button type="button" onClick={() => setPreviewId(visible[previewIndex + 1].id)} aria-label="Foto seguinte" className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/15 text-2xl text-white hover:bg-white/30">›</button>
              )}
            </div>

            <div className="w-full shrink-0 space-y-5 overflow-y-auto p-6 md:w-96">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-bold text-gray-900" title={preview.filename}>{preview.filename}</div>
                  <div className="text-xs text-gray-400">{preview.width}×{preview.height} · {formatBytes(preview.sizeBytes)}</div>
                </div>
                <button type="button" onClick={() => setPreviewId(null)} aria-label="Pechar" className="text-2xl leading-none text-gray-400 hover:text-black">×</button>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-gray-500">Ligazón interna</div>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={absoluteUrl(preview.url)}
                    onFocus={(e) => e.currentTarget.select()}
                    className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700"
                    data-testid="photo-link"
                  />
                  <button type="button" onClick={() => copyLink('url', absoluteUrl(preview.url))} className="rounded-lg bg-[#4a5d23] px-3 text-xs font-bold uppercase tracking-widest text-white">
                    {copied === 'url' ? 'Copiada ✓' : 'Copiar'}
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[11px] text-gray-400">
                  <span className="truncate">Miniatura: <span className="font-mono">{preview.thumbUrl}</span></span>
                  <button type="button" onClick={() => copyLink('thumb', absoluteUrl(preview.thumbUrl))} className="shrink-0 font-bold uppercase tracking-widest text-[#4a5d23]">
                    {copied === 'thumb' ? 'Copiada ✓' : 'Copiar'}
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-gray-500">Carpeta</div>
                <select
                  value={preview.folderId ?? ''}
                  onChange={(e) => movePhotos([preview.id], e.target.value === '' ? null : Number(e.target.value))}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-black"
                >
                  <option value="">Sen carpeta</option>
                  {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>

              <button
                type="button"
                onClick={() => toggleCover(preview)}
                className={`w-full rounded-lg border px-4 py-3 text-xs font-bold uppercase tracking-widest transition-colors ${
                  preview.isCover ? 'border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100' : 'border-[#4a5d23] text-[#4a5d23] hover:bg-[#4a5d23] hover:text-white'
                }`}
              >
                {preview.isCover ? `★ Portada nº ${preview.coverOrder} · quitar` : '☆ Usar como portada'}
              </button>

              <button
                type="button"
                onClick={() => setVisibility([preview.id], !preview.isHidden)}
                data-testid="toggle-hidden"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-xs font-bold uppercase tracking-widest text-gray-700 hover:bg-gray-100"
              >
                {preview.isHidden ? '👁 Amosar na galería pública' : '🚫 Agochar da galería pública'}
              </button>

              <button
                type="button"
                onClick={() => useAsSiteIcon(preview)}
                data-testid="use-as-icon"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-xs font-bold uppercase tracking-widest text-gray-700 hover:bg-gray-100"
              >
                {preview.uid === siteIcon ? '🌐 Icona actual da web' : '🌐 Usar como icona da web'}
              </button>

              <button type="button" onClick={() => deletePhotos([preview.id])} className="w-full text-xs font-bold uppercase tracking-widest text-red-600 hover:text-red-800">
                Borrar foto
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default GalleryAdmin;
