import React, { useEffect, useState } from 'react';
import { AnalyticsRow, AnalyticsSummary, apiErrorMessage, backendApi, BasicAuth } from '../services/backendApi';
import { isTrackingDisabled, setTrackingDisabled } from '../services/analytics';

const SECTION_NAMES: Record<string, string> = {
  home: 'Inicio', events: 'Axenda', gallery: 'Galería', menu: 'Carta', reservations: 'Reservas', projects: 'Proxectos',
  careers: 'Equipo / Traballa', legal: 'Aviso legal', privacy: 'Privacidade', cookies: 'Cookies', other: 'Outras',
};
const DEVICE_NAMES: Record<string, string> = { mobile: 'Móbil', desktop: 'Ordenador', tablet: 'Tableta' };
const RANGES = [7, 30, 90, 365];

const delta = (now: number, prev: number) => {
  if (!prev) return now ? '+100 %' : '—';
  const d = Math.round(((now - prev) / prev) * 100);
  return `${d > 0 ? '+' : ''}${d} %`;
};

const Kpi: React.FC<{ label: string; value: number | string; sub?: string; testId?: string }> = ({ label, value, sub, testId }) => (
  <div className="rounded-lg border border-gray-200 bg-white p-4" data-testid={testId}>
    <div className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{label}</div>
    <div className="mt-1 text-3xl font-black text-gray-900">{value}</div>
    {sub && <div className="mt-1 text-xs text-gray-500">{sub}</div>}
  </div>
);

const BarList: React.FC<{ title: string; rows: AnalyticsRow[]; label?: (k: string) => string; testId?: string }> = ({ title, rows, label, testId }) => {
  const max = Math.max(1, ...rows.map((r) => r.views));
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4" data-testid={testId}>
      <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-gray-700">{title}</h4>
      {rows.length === 0 ? (
        <p className="text-xs italic text-gray-400">Sen datos todavía.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.key} className="text-xs">
              <div className="flex justify-between gap-2">
                <span className="truncate text-gray-700">{label ? label(r.key) : r.key}</span>
                <span className="shrink-0 font-bold text-gray-900">{r.views} <span className="font-normal text-gray-400">· {r.visitors} vis.</span></span>
              </div>
              <div className="mt-1 h-1.5 rounded bg-gray-100"><div className="h-1.5 rounded bg-[#4a5d23]" style={{ width: `${(r.views / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const AnalyticsAdmin: React.FC<{ auth: BasicAuth }> = ({ auth }) => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [optOut, setOptOut] = useState(isTrackingDisabled());

  const load = React.useCallback(() => {
    setLoading(true);
    setError('');
    backendApi.admin
      .analyticsSummary(auth, days)
      .then(setData)
      .catch((e) => setError(apiErrorMessage(e, 'Non se puideron cargar as estatísticas.')))
      .finally(() => setLoading(false));
  }, [auth, days]);

  useEffect(() => {
    load();
  }, [load]);

  const maxDay = Math.max(1, ...(data?.daily.map((d) => d.views) ?? [1]));

  return (
    <div data-testid="analytics-admin">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900">Estatísticas da web</h2>
        <div className="ml-auto flex gap-1">
          {RANGES.map((r) => (
            <button key={r} type="button" onClick={() => setDays(r)} data-testid={`range-${r}`}
              className={`rounded px-3 py-1 text-xs font-bold ${days === r ? 'bg-[#4a5d23] text-white' : 'border border-gray-300 text-gray-600 hover:bg-gray-100'}`}>
              {r === 365 ? '1 ano' : `${r} días`}
            </button>
          ))}
          <button type="button" onClick={load} className="rounded border border-gray-300 px-3 py-1 text-xs font-bold text-gray-600 hover:bg-gray-100">↻</button>
        </div>
      </div>

      {error && <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</div>}
      {loading && !data && <div className="py-16 text-center italic text-gray-400">Cargando...</div>}

      {data && (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi testId="kpi-online" label="Agora na web" value={data.onlineNow} sub="últimos 5 min" />
            <Kpi testId="kpi-today" label="Hoxe" value={data.viewsToday} sub={`${data.visitorsToday} visitantes`} />
            <Kpi testId="kpi-views" label={`Visitas (${data.days} d)`} value={data.views} sub={`${delta(data.views, data.viewsPrev)} vs período anterior`} />
            <Kpi testId="kpi-visitors" label="Visitantes" value={data.visitors} sub={`${delta(data.visitors, data.visitorsPrev)} vs período anterior`} />
            <Kpi label="Páxinas / visitante" value={data.visitors ? (data.views / data.visitors).toFixed(1) : '—'} />
          </div>

          <div className="mt-4 rounded-lg border border-gray-200 bg-white p-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-gray-700">Visitas por día</h4>
            <div className="flex h-40 items-end gap-px" data-testid="daily-chart">
              {data.daily.map((d) => (
                <div key={d.date} className="group relative flex h-full flex-1 items-end" title={`${d.date}: ${d.views} visitas · ${d.visitors} visitantes`}>
                  <div className="w-full rounded-t bg-[#8aa64a] group-hover:bg-[#4a5d23]" style={{ height: `${(d.views / maxDay) * 100}%`, minHeight: d.views ? 2 : 0 }} />
                </div>
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-gray-400"><span>{data.daily[0]?.date}</span><span>{data.daily[data.daily.length - 1]?.date}</span></div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <BarList testId="by-section" title="Visitas por sección" rows={data.sections} label={(k) => SECTION_NAMES[k] ?? k} />
            <BarList title="Páxinas máis vistas" rows={data.pages} />
            <BarList title="De onde chegan" rows={data.referrers} />
            <BarList title="Dispositivos" rows={data.devices} label={(k) => DEVICE_NAMES[k] ?? k} />
            <BarList title="Navegadores" rows={data.browsers} />
            <BarList title="Idiomas" rows={data.languages} />
          </div>
        </div>
      )}

      <div className="mt-8 rounded-lg border border-gray-200 bg-white p-4 text-xs text-gray-600">
        <p className="mb-2">
          Analítica propia, sen cookies nin cesión de datos a terceiros: non se garda a IP; só un código diario non reversible para contar visitantes
          únicos. Os datos consérvanse 400 días. Os visitantes mostrados son a suma dos visitantes únicos de cada día.
        </p>
        <label className="flex items-center gap-2 font-bold">
          <input type="checkbox" checked={optOut} data-testid="opt-out"
            onChange={(e) => { setTrackingDisabled(e.target.checked); setOptOut(e.target.checked); }} />
          Non contar as miñas visitas desde este navegador
        </label>
      </div>
    </div>
  );
};

export default AnalyticsAdmin;
