import React, { useState } from 'react';
import { ApiError, apiErrorMessage, backendApi, BasicAuth } from '../services/backendApi';

const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Madrid' });

/** Alta de reservas desde o CRM (teléfono, mostrador...). Queda confirmada por defecto. */
const ReservationCreateAdmin: React.FC<{ auth: BasicAuth; onCreated?: () => void }> = ({ auth, onCreated }) => {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayIso());
  const [time, setTime] = useState('21:00');
  const [party, setParty] = useState('2');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<'CONFIRMED' | 'PENDING'>('CONFIRMED');
  const [sendEmail, setSendEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const submit = async (ignoreLimits: boolean) => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const r = await backendApi.admin.createReservation(auth, {
        date,
        time,
        partySize: Number(party),
        customer: { name: name.trim(), phone: phone.trim() || null, email: email.trim() || null },
        notes: notes.trim() || null,
        status,
        ignoreLimits,
        sendEmail: sendEmail && !!email.trim(),
      });
      setFull(false);
      setMsg(`Reserva ${r.id} creada para ${name.trim()} (${date} ${time}, ${party} persoas).`);
      setName('');
      setPhone('');
      setEmail('');
      setNotes('');
      onCreated?.();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setFull(true);
        setError('Ese slot está cheo. Podes crear a reserva igualmente.');
      } else {
        setFull(false);
        setError(apiErrorMessage(e, 'Non se puido crear a reserva.'));
      }
    } finally {
      setBusy(false);
    }
  };

  const canSubmit = !!name.trim() && !!date && /^\d{2}:\d{2}$/.test(time) && Number(party) >= 1;
  const field = 'mt-1 w-full rounded border border-gray-200 bg-white p-2 text-sm text-black';
  const label = 'text-[11px] font-bold uppercase tracking-widest text-gray-600';

  return (
    <div className="rounded-xl border border-gray-200 bg-white" data-testid="reservation-create">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="create-toggle" className="flex w-full items-center justify-between px-6 py-4 text-left">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-gray-400">Nova reserva</div>
          <div className="text-sm text-gray-600">Crear unha reserva desde o CRM (teléfono, mostrador...)</div>
        </div>
        <span className="text-gray-400">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <form
          className="border-t border-gray-100 px-6 pb-6 pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmit && !busy) submit(false);
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block"><span className={label}>Data *</span><input type="date" required value={date} onChange={(e) => { setDate(e.target.value); setFull(false); }} className={field} data-testid="new-res-date" /></label>
            <label className="block"><span className={label}>Hora *</span><input type="time" required value={time} onChange={(e) => { setTime(e.target.value); setFull(false); }} className={field} data-testid="new-res-time" /></label>
            <label className="block"><span className={label}>Persoas *</span><input type="number" min={1} max={200} required value={party} onChange={(e) => { setParty(e.target.value); setFull(false); }} className={field} data-testid="new-res-party" /></label>
            <label className="block">
              <span className={label}>Estado</span>
              <select value={status} onChange={(e) => setStatus(e.target.value as 'CONFIRMED' | 'PENDING')} className={field} data-testid="new-res-status">
                <option value="CONFIRMED">Confirmada</option>
                <option value="PENDING">Pendente</option>
              </select>
            </label>
            <label className="block"><span className={label}>Nome *</span><input type="text" required value={name} onChange={(e) => setName(e.target.value)} className={field} data-testid="new-res-name" /></label>
            <label className="block"><span className={label}>Teléfono</span><input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} data-testid="new-res-phone" /></label>
            <label className="block sm:col-span-2"><span className={label}>Correo</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} data-testid="new-res-email" /></label>
            <label className="block sm:col-span-2 lg:col-span-4"><span className={label}>Observacións</span><input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={field} placeholder="Alerxias, terraza, aniversario..." data-testid="new-res-notes" /></label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!canSubmit || busy} data-testid="new-res-submit" className="rounded bg-[#4a5d23] px-5 py-2 text-xs font-bold uppercase tracking-widest text-white hover:bg-[#5b722d] disabled:opacity-40">
              {busy ? 'Creando...' : 'Crear reserva'}
            </button>
            {full && (
              <button type="button" disabled={busy} onClick={() => submit(true)} data-testid="new-res-force" className="rounded border border-amber-500 px-5 py-2 text-xs font-bold uppercase tracking-widest text-amber-700 hover:bg-amber-50 disabled:opacity-40">
                Crear igualmente
              </button>
            )}
            {status === 'CONFIRMED' && (
              <label className={`flex items-center gap-2 text-xs ${email.trim() ? 'text-gray-700' : 'text-gray-300'}`}>
                <input type="checkbox" checked={sendEmail} disabled={!email.trim()} onChange={(e) => setSendEmail(e.target.checked)} />
                Enviar correo de confirmación
              </label>
            )}
          </div>
          {msg && <p className="mt-3 text-xs text-green-700" role="status" data-testid="new-res-msg">{msg}</p>}
          {error && <p className="mt-3 text-xs text-red-700" role="alert">{error}</p>}
        </form>
      )}
    </div>
  );
};

export default ReservationCreateAdmin;
