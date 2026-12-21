import React, { useEffect, useMemo, useState } from 'react';
import { apiErrorMessage, backendApi, BasicAuth } from '../services/backendApi';
import {
  DAY_LABELS,
  DAY_NAMES,
  ScheduleRow,
  formatScheduleRows,
  newRow,
  parseScheduleText,
  rowIsComplete,
} from '../services/scheduleText';

interface ScheduleEditorProps {
  auth: BasicAuth;
  /** Clave da configuración onde se garda o texto (ex: horario, horario-cocina). */
  configKey: string;
  title: string;
  hint: string;
}

const ScheduleEditor: React.FC<ScheduleEditorProps> = ({ auth, configKey, title, hint }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [saved, setSaved] = useState('');
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [rawMode, setRawMode] = useState(false);
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    backendApi.admin
      .listConfig(auth)
      .then((items) => {
        if (cancelled) return;
        const value = String((Array.isArray(items) ? items : []).find((i) => i.key === configKey)?.value ?? '').trim();
        const parsed = parseScheduleText(value);
        setSaved(value);
        setRawText(value);
        if (parsed === null) setRawMode(true); // texto que o editor non entende: ensínase tal cal
        else setRows(parsed);
      })
      .catch((e) => {
        if (!cancelled) setError(apiErrorMessage(e, 'Non se puido cargar o horario.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [auth, configKey]);

  const text = rawMode ? rawText.trim() : formatScheduleRows(rows);
  const dirty = text !== saved;
  const incomplete = !rawMode && rows.some((r) => !rowIsComplete(r));
  const previewLines = useMemo(() => (text ? text.split(/\s*\|\s*/) : []), [text]);

  const update = (id: string, patch: Partial<ScheduleRow>) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setNotice('');
  };

  const toggleDay = (r: ScheduleRow, d: number) => update(r.id, { days: r.days.map((v, i) => (i === d ? !v : v)) });

  const addRow = () => {
    // Suxire os días que aínda non teñen horario.
    const used = rows.reduce((acc, r) => acc.map((v, i) => v || r.days[i]), Array(7).fill(false) as boolean[]);
    setRows((rs) => [...rs, newRow(used.map((u) => !u))]);
    setNotice('');
  };

  const toRaw = () => {
    setRawText(formatScheduleRows(rows));
    setRawMode(true);
    setError('');
  };

  const toEditor = () => {
    const parsed = parseScheduleText(rawText);
    if (parsed === null) {
      setError('Ese texto non se pode amosar no editor visual (ten notas ou un formato diferente). Mantense como texto.');
      return;
    }
    setRows(parsed);
    setRawMode(false);
    setError('');
  };

  const save = async () => {
    setIsSaving(true);
    setError('');
    try {
      await backendApi.admin.setConfig(auth, configKey, text);
      setSaved(text);
      setNotice(text ? 'Horario gardado.' : 'Horario baleiro gardado: non se amosa na web.');
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido gardar o horario.'));
    } finally {
      setIsSaving(false);
    }
  };

  const timeInput = 'rounded border border-gray-200 p-1.5 text-sm text-black';

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6" data-testid={`schedule-${configKey}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-gray-400">{title}</div>
          <div className="text-sm text-gray-600">{hint}</div>
        </div>
        <button type="button" onClick={rawMode ? toEditor : toRaw} className="text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-black">
          {rawMode ? 'Usar o editor' : 'Editar como texto'}
        </button>
      </div>

      {isLoading ? (
        <div className="text-sm italic text-gray-400">Cargando...</div>
      ) : (
        <>
          {error && (
            <div className="mb-3 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              <span>{error}</span>
              <button type="button" onClick={() => setError('')} className="text-xs font-bold uppercase text-red-500">✕</button>
            </div>
          )}

          {rawMode ? (
            <div>
              <textarea
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setNotice('');
                }}
                rows={3}
                className="w-full rounded border border-gray-200 p-2 text-sm text-black"
                aria-label={`${title} (texto)`}
              />
              <p className="mt-1 text-[11px] text-gray-400">Separa as liñas con | (ex: Mar–Xov 19:00–00:00 | Ven–Sáb 13:00–02:00).</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((r) => (
                <div key={r.id} className="rounded-lg border border-gray-200 p-3" data-testid="schedule-row">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {DAY_LABELS.map((d, i) => (
                      <button
                        key={d}
                        type="button"
                        title={DAY_NAMES[i]}
                        aria-pressed={r.days[i]}
                        onClick={() => toggleDay(r, i)}
                        className={`h-9 min-w-[2.75rem] rounded-full border px-2 text-xs font-bold uppercase tracking-wider transition-colors ${
                          r.days[i] ? 'border-[#4a5d23] bg-[#4a5d23] text-white' : 'border-gray-200 text-gray-500 hover:border-gray-400'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                    <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} aria-label="Borrar liña" className="ml-auto text-xs font-bold uppercase tracking-widest text-red-600">
                      Borrar
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-500">
                      <input type="checkbox" checked={r.closed} onChange={(e) => update(r.id, { closed: e.target.checked })} className="h-4 w-4 accent-[#4a5d23]" />
                      Pechado
                    </label>
                    {!r.closed && (
                      <>
                        {r.slots.map((s, si) => (
                          <span key={si} className="flex items-center gap-1.5" data-testid="schedule-slot">
                            <input type="time" aria-label="Abre" value={s.open} onChange={(e) => update(r.id, { slots: r.slots.map((x, k) => (k === si ? { ...x, open: e.target.value } : x)) })} className={timeInput} />
                            <span className="text-gray-400">–</span>
                            <input type="time" aria-label="Pecha" value={s.close} onChange={(e) => update(r.id, { slots: r.slots.map((x, k) => (k === si ? { ...x, close: e.target.value } : x)) })} className={timeInput} />
                            {r.slots.length > 1 && (
                              <button type="button" aria-label="Quitar franxa" onClick={() => update(r.id, { slots: r.slots.filter((_, k) => k !== si) })} className="px-1 text-gray-400 hover:text-red-600">✕</button>
                            )}
                          </span>
                        ))}
                        {r.slots.length < 3 && (
                          <button type="button" onClick={() => update(r.id, { slots: [...r.slots, { open: '20:00', close: '23:30' }] })} className="text-[10px] font-bold uppercase tracking-widest text-[#4a5d23]">
                            + Outra franxa
                          </button>
                        )}
                      </>
                    )}
                  </div>
                  {!rowIsComplete(r) && <div className="mt-2 text-[11px] text-amber-600">Marca polo menos un día e completa as horas para que se garde esta liña.</div>}
                </div>
              ))}
              {rows.length === 0 && <div className="rounded-lg border border-dashed border-gray-300 py-6 text-center text-sm italic text-gray-400">Sen horario: non se amosa na web.</div>}
              <button type="button" onClick={addRow} className="rounded border border-[#4a5d23] px-4 py-2 text-xs font-bold uppercase tracking-widest text-[#4a5d23] transition-colors hover:bg-[#4a5d23] hover:text-white">
                + Engadir liña
              </button>
            </div>
          )}

          <div className="mt-4 rounded-lg bg-gray-50 px-4 py-3">
            <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Así se verá na web</div>
            {previewLines.length > 0 ? (
              <div className="mt-1 font-semibold leading-relaxed text-gray-800" data-testid="schedule-preview">
                {previewLines.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </div>
            ) : (
              <div className="mt-1 text-sm italic text-gray-400">Nada (non se amosa).</div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={save} disabled={isSaving || !dirty} className="rounded bg-[#4a5d23] px-5 py-2 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-40">
              {isSaving ? 'Gardando...' : 'Gardar horario'}
            </button>
            {dirty && <span className="text-[11px] text-gray-400">Hai cambios sen gardar{incomplete ? ' (as liñas incompletas non se gardarán)' : ''}.</span>}
            {notice && !dirty && <span className="text-[11px] font-bold text-[#4a5d23]" role="status">{notice}</span>}
          </div>
        </>
      )}
    </div>
  );
};

export default ScheduleEditor;
