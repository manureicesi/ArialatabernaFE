import React, { useEffect, useRef, useState } from 'react';
import { apiErrorMessage, backendApi, BasicAuth } from '../services/backendApi';
import { prepareImageForUpload } from '../services/imageUpload';
import GalleryPicker from './GalleryPicker';

/** Icona da web (favicon): elixila da galería ou súbea (non se amosa na galería pública). */
const SiteIconAdmin: React.FC<{ auth: BasicAuth }> = ({ auth }) => {
  const [uid, setUid] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    backendApi.admin
      .listConfig(auth)
      .then((rows) => setUid(String(rows.find((r) => r.key === 'icono-web')?.value ?? '')))
      .catch((e) => setError(apiErrorMessage(e, 'Non se puido cargar a icona.')));
  }, [auth]);

  const save = async (value: string) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await backendApi.admin.setConfig(auth, 'icono-web', value);
      setUid(value);
      setMsg(value ? 'Icona gardada. Os navegadores poden tardar un pouco en actualizala.' : 'Icona quitada: úsase a icona por defecto.');
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido gardar a icona.'));
    } finally {
      setBusy(false);
    }
  };

  const upload = async (file: File) => {
    setBusy(true);
    setError('');
    try {
      const { blob, filename } = await prepareImageForUpload(file);
      const photo = await backendApi.admin.uploadPhoto(auth, blob, filename, null, true);
      await save(photo.uid);
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido subir a icona.'));
      setBusy(false);
    }
  };

  return (
    <div className="mb-8 rounded-lg border border-gray-200 bg-white p-5" data-testid="site-icon-admin">
      <h3 className="text-sm font-bold uppercase tracking-widest text-gray-800">Icona da web</h3>
      <p className="mt-1 text-xs text-gray-500">Aparece na pestana do navegador. Recórtase en cadrado; mellor unha imaxe cadrada.</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          {uid ? <img src={`/api/v1/photos/${uid}/icon`} alt="Icona actual" className="h-full w-full object-cover" data-testid="site-icon-preview" /> : <span className="text-[10px] text-gray-400">por defecto</span>}
        </div>
        <button type="button" disabled={busy} onClick={() => setPicking(true)} className="rounded-lg bg-[#4a5d23] px-4 py-2 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#5b722d] disabled:opacity-50" data-testid="icon-pick">
          Elixir da galería
        </button>
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="rounded-lg border border-[#4a5d23] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#4a5d23] hover:bg-[#4a5d23] hover:text-white disabled:opacity-50">
          Subir icona
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" data-testid="icon-file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
        {uid && (
          <button type="button" disabled={busy} onClick={() => save('')} className="text-xs font-bold uppercase tracking-widest text-red-600 hover:text-red-800">
            Quitar
          </button>
        )}
      </div>
      {msg && <p className="mt-3 text-xs text-green-700" role="status">{msg}</p>}
      {error && <p className="mt-3 text-xs text-red-700" role="alert">{error}</p>}
      {picking && (
        <GalleryPicker
          auth={auth}
          onClose={() => setPicking(false)}
          onPick={(p) => {
            setPicking(false);
            save(p.uid);
          }}
        />
      )}
    </div>
  );
};

export default SiteIconAdmin;
