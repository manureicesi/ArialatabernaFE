import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackendGallery, BackendPublicPhoto } from '../services/backendApi';
import { useI18n } from '../i18n/LanguageContext';
import JustifiedGrid from './JustifiedGrid';

interface GallerySectionProps {
  gallery: BackendGallery | null;
  isLoading: boolean;
}

const ALL = 'all';

/** Visor a pantalla completa: frechas, teclado, deslizar en móbil e precarga das veciñas. */
const Lightbox: React.FC<{
  photos: BackendPublicPhoto[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}> = ({ photos, index, onIndex, onClose }) => {
  const { t } = useI18n();
  const touchStart = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const photo = photos[index];
  const hasPrev = index > 0;
  const hasNext = index < photos.length - 1;

  const go = useCallback(
    (delta: number) => {
      const next = index + delta;
      if (next >= 0 && next < photos.length) onIndex(next);
    },
    [index, photos.length, onIndex]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [go, onClose]);

  // Precarga a anterior e a seguinte para que o cambio sexa instantáneo.
  useEffect(() => {
    [photos[index - 1], photos[index + 1]].forEach((p) => {
      if (p) new Image().src = p.url;
    });
  }, [index, photos]);

  if (!photo) return null;

  return (
    <div
      className="fixed inset-0 z-[140] bg-black/95 flex items-center justify-center animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={t.gallery.viewer}
      onClick={onClose}
      onTouchStart={(e) => (touchStart.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStart.current === null) return;
        const dx = e.changedTouches[0].clientX - touchStart.current;
        touchStart.current = null;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
      }}
    >
      <img
        key={photo.id}
        src={photo.url}
        alt=""
        className="max-h-[92vh] max-w-[96vw] object-contain select-none shadow-2xl"
        style={{ backgroundImage: `url(${photo.thumbUrl})`, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }}
        onClick={(e) => e.stopPropagation()}
        draggable={false}
      />

      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label={t.common.close}
        className="absolute top-4 right-4 h-11 w-11 flex items-center justify-center rounded-full bg-white/10 text-white text-2xl hover:bg-white/25 transition-colors"
      >
        ×
      </button>

      {hasPrev && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(-1);
          }}
          aria-label={t.gallery.previous}
          className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 h-12 w-12 flex items-center justify-center rounded-full bg-white/10 text-white text-3xl hover:bg-white/25 transition-colors"
        >
          ‹
        </button>
      )}
      {hasNext && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(1);
          }}
          aria-label={t.gallery.next}
          className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 h-12 w-12 flex items-center justify-center rounded-full bg-white/10 text-white text-3xl hover:bg-white/25 transition-colors"
        >
          ›
        </button>
      )}

      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/60 text-xs tracking-[0.3em]" aria-live="polite">
        {index + 1} / {photos.length}
      </div>
    </div>
  );
};

const GallerySection: React.FC<GallerySectionProps> = ({ gallery, isLoading }) => {
  const { t } = useI18n();
  const [folder, setFolder] = useState<string>(ALL);
  const appliedDefault = useRef(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const photos = useMemo(() => {
    if (!gallery) return [];
    if (folder === ALL) return gallery.photos;
    return gallery.photos.filter((p) => String(p.folderId) === folder);
  }, [gallery, folder]);

  // Primeira vez que chega a galería: abrir a carpeta por defecto configurada no CRM (se hai).
  useEffect(() => {
    if (!gallery || appliedDefault.current) return;
    appliedDefault.current = true;
    if (gallery.defaultFolderId != null && gallery.folders.some((f) => f.id === gallery.defaultFolderId)) {
      setFolder(String(gallery.defaultFolderId));
    }
  }, [gallery]);

  // Se a carpeta escollida desaparece (ou queda baleira), volver a "Todas".
  useEffect(() => {
    if (folder !== ALL && gallery && !gallery.folders.some((f) => String(f.id) === folder)) setFolder(ALL);
  }, [gallery, folder]);

  const close = useCallback(() => setOpenIndex(null), []);
  const folders = gallery?.folders ?? [];

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8">
      <div className="text-center mb-14">
        <h2 className="text-5xl md:text-7xl font-black uppercase tracking-tighter mb-4">{t.gallery.title}</h2>
        <p className="text-[#4a5d23] font-bold tracking-[0.3em] text-sm uppercase">{t.gallery.subtitle}</p>
      </div>

      {folders.length > 0 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-4 mb-8 md:justify-center" role="tablist" aria-label={t.gallery.folders}>
          {[{ id: ALL, name: t.gallery.all }, ...folders.map((f) => ({ id: String(f.id), name: f.name }))].map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={folder === f.id}
              onClick={() => setFolder(f.id)}
              className={`px-6 py-2 whitespace-nowrap rounded-full text-[10px] font-bold uppercase tracking-widest transition-all border ${
                folder === f.id ? 'bg-[#4a5d23] border-[#4a5d23] text-white' : 'border-gray-200 text-gray-500 hover:text-black hover:border-black'
              }`}
            >
              {f.name}
            </button>
          ))}
        </div>
      )}

      {isLoading && !gallery ? (
        <div className="py-32 text-center text-gray-400 italic">{t.common.loading}</div>
      ) : photos.length === 0 ? (
        <div className="border border-dashed border-gray-300 py-24 text-center">
          <p className="font-serif italic text-2xl text-gray-500">{t.gallery.empty}</p>
        </div>
      ) : (
        <JustifiedGrid
          items={photos}
          renderItem={(photo, size) => {
            const index = photos.findIndex((p) => p.id === photo.id);
            return (
              <button
                type="button"
                onClick={() => setOpenIndex(index)}
                aria-label={`${t.gallery.openPhoto} ${index + 1}`}
                className="group relative block w-full h-full overflow-hidden bg-gray-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#8aa64a]"
                style={{ width: size.width, height: size.height }}
              >
                <img
                  src={photo.thumbUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors" />
              </button>
            );
          }}
        />
      )}

      {openIndex !== null && <Lightbox photos={photos} index={openIndex} onIndex={setOpenIndex} onClose={close} />}
    </div>
  );
};

export default GallerySection;
