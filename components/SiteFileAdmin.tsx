import React, { useEffect, useRef, useState } from 'react';
import { apiErrorMessage, backendApi, BasicAuth, SiteFileInfo } from '../services/backendApi';

/** Rider técnico (PDF, PNG ou JPG) que se amosa para descargar na páxina de Proxectos, entre o título e o formulario. */
const KEY = 'rider-tecnico';

const SiteFileAdmin: React.FC<{ auth: BasicAuth }> = ({ auth }) => {
  const [file, setFile] = useState<SiteFileInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    backendApi.getSiteFiles().then((fs) => setFile(fs.find((f) => f.key === KEY) ?? null)).catch(() => {});
  }, []);

  const upload = async (f: File) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      setFile(await backendApi.admin.uploadSiteFile(auth, KEY, f, f.name));
      setMsg('Rider gardado. Xa se pode descargar na páxina de Proxectos.');
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido subir o ficheiro.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Quitar o rider técnico da web?')) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      await backendApi.admin.deleteSiteFile(auth, KEY);
      setFile(null);
      setMsg('Rider quitado.');
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido quitar o ficheiro.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-8 rounded-lg border border-gray-200 bg-white p-5" data-testid="rider-admin">
      <h3 className="text-sm font-bold uppercase tracking-widest text-gray-800">Rider técnico</h3>
      <p className="mt-1 text-xs text-gray-500">Ficheiro PDF, PNG ou JPG que se pode descargar na páxina de Proxectos, debaixo do título e antes do formulario.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {file ? (
          <a href={file.url} className="text-sm font-bold text-[#4a5d23] underline" data-testid="rider-current">
            {file.filename} <span className="font-normal text-gray-400">({Math.max(1, Math.round(file.sizeBytes / 1024))} KB)</span>
          </a>
        ) : (
          <span className="text-xs italic text-gray-400">Ningún ficheiro subido: non se amosa nada na web.</span>
        )}
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="rounded-lg bg-[#4a5d23] px-4 py-2 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#5b722d] disabled:opacity-50">
          {file ? 'Substituír' : 'Subir ficheiro'}
        </button>
        <input ref={input} type="file" accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg" className="hidden" data-testid="rider-file"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f); }} />
        {file && (
          <button type="button" disabled={busy} onClick={remove} className="text-xs font-bold uppercase tracking-widest text-red-600 hover:text-red-800">
            Quitar
          </button>
        )}
      </div>
      {msg && <p className="mt-3 text-xs text-green-700" role="status">{msg}</p>}
      {error && <p className="mt-3 text-xs text-red-700" role="alert">{error}</p>}
    </div>
  );
};

export default SiteFileAdmin;
