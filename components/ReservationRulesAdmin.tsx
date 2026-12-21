import React, { useEffect, useState } from 'react';
import { apiErrorMessage, backendApi, BasicAuth } from '../services/backendApi';

type Field = { key: string; label: string; hint: string; min: number; max: number; options?: number[] };

export const RESERVATION_RULE_KEYS = [
  'reservas-max-por-slot',
  'reservas-min-persoas',
  'reservas-max-persoas',
  'reservas-max-persoas-slot',
  'reservas-duracion-slot',
  'reservas-antelacion-horas',
  'reservas-dias-max',
];

const FIELDS: Field[] = [
  { key: 'reservas-max-por-slot', label: 'Máx. reservas por slot', hint: 'Cantas reservas se aceptan á mesma hora.', min: 1, max: 100 },
  { key: 'reservas-max-persoas', label: 'Máx. persoas por reserva', hint: 'Grupos máis grandes teñen que chamar.', min: 1, max: 100 },
  { key: 'reservas-min-persoas', label: 'Mín. persoas por reserva', hint: 'Normalmente 1.', min: 1, max: 50 },
  { key: 'reservas-max-persoas-slot', label: 'Máx. persoas por slot', hint: 'Total de comensais á mesma hora. 0 = sen límite.', min: 0, max: 1000 },
  { key: 'reservas-duracion-slot', label: 'Duración do slot (min)', hint: 'Cada canto tempo hai unha hora reservable.', min: 10, max: 120, options: [10, 15, 20, 30, 45, 60, 90, 120] },
  { key: 'reservas-antelacion-horas', label: 'Antelación mínima (horas)', hint: 'Cunha antelación menor non se pode reservar. 0 = sen mínimo.', min: 0, max: 168 },
  { key: 'reservas-dias-max', label: 'Reservar con ata (días)', hint: 'Cantos días cara adiante se pode reservar. 0 = sen límite.', min: 0, max: 365 },
];

const DEFAULTS: Record<string, string> = {
  'reservas-max-por-slot': '3', 'reservas-min-persoas': '1', 'reservas-max-persoas': '6', 'reservas-max-persoas-slot': '0',
  'reservas-duracion-slot': '30', 'reservas-antelacion-horas': '0', 'reservas-dias-max': '0',
};

/** Regras das reservas: límites por slot e por reserva, duración do slot, antelación... (gárdanse na config). */
const ReservationRulesAdmin: React.FC<{ auth: BasicAuth; onSaved?: () => void }> = ({ auth, onSaved }) => {
  const [saved, setSaved] = useState<Record<string, string>>(DEFAULTS);
  const [values, setValues] = useState<Record<string, string>>(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    backendApi.admin
      .listConfig(auth)
      .then((rows) => {
        const next = { ...DEFAULTS };
        for (const k of RESERVATION_RULE_KEYS) {
          const v = rows.find((r) => r.key === k)?.value;
          if (v !== undefined && v !== '') next[k] = String(v);
        }
        setSaved(next);
        setValues(next);
      })
      .catch((e) => setError(apiErrorMessage(e, 'Non se puideron cargar as regras.')));
  }, [auth]);

  const dirty = RESERVATION_RULE_KEYS.filter((k) => values[k] !== saved[k]);

  const save = async () => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      // Se sobe o máximo gárdase primeiro; se non, primeiro o mínimo (para que nunca quede mín > máx).
      const raisingMax = Number(values['reservas-max-persoas']) > Number(saved['reservas-max-persoas']);
      const order = [...dirty].sort((a, b) => {
        const rank = (k: string) => (k === 'reservas-max-persoas' ? (raisingMax ? 0 : 2) : k === 'reservas-min-persoas' ? (raisingMax ? 2 : 0) : 1);
        return rank(a) - rank(b);
      });
      const done: Record<string, string> = {};
      try {
        for (const k of order) {
          await backendApi.admin.setConfig(auth, k, values[k]);
          done[k] = values[k];
        }
      } finally {
        if (Object.keys(done).length) setSaved((prev) => ({ ...prev, ...done }));
      }
      setMsg('Regras gardadas. Aplícanse xa ás novas reservas.');
      onSaved?.();
    } catch (e) {
      setError(apiErrorMessage(e, 'Non se puido gardar.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white" data-testid="reservation-rules">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="rules-toggle" className="flex w-full items-center justify-between px-6 py-4 text-left">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-gray-400">Regras das reservas</div>
          <div className="text-sm text-gray-600">
            {saved['reservas-max-por-slot']} reservas/slot · {saved['reservas-min-persoas']}–{saved['reservas-max-persoas']} persoas · slots de {saved['reservas-duracion-slot']} min
          </div>
        </div>
        <span className="text-gray-400">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
      <div className="border-t border-gray-100 px-6 pb-6 pt-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-600">{f.label}</span>
            {f.options ? (
              <select value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} data-testid={`rule-${f.key}`}
                className="mt-1 w-full rounded border border-gray-200 bg-white p-2 text-sm text-black">
                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <input type="number" min={f.min} max={f.max} step={1} value={values[f.key]} data-testid={`rule-${f.key}`}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                className="mt-1 w-full rounded border border-gray-200 bg-white p-2 text-sm text-black" />
            )}
            <span className="mt-1 block text-[11px] text-gray-400">{f.hint}</span>
          </label>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy || dirty.length === 0} onClick={save} data-testid="rules-save"
          className="rounded bg-[#4a5d23] px-5 py-2 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#5b722d] disabled:opacity-40">
          {busy ? 'Gardando...' : 'Gardar regras'}
        </button>
        {dirty.length > 0 && !busy && <span className="text-xs text-gray-500">Cambios sen gardar</span>}
        {msg && <span className="text-xs text-green-700" role="status">{msg}</span>}
        {error && <span className="text-xs text-red-700" role="alert">{error}</span>}
      </div>
      </div>
      )}
    </div>
  );
};

export default ReservationRulesAdmin;
