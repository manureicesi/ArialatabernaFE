/**
 * Horarios en texto: a web e o backend gardan un texto simple ("Mar–Xov 19:00–00:00 | Ven–Sáb 13:00–02:00"),
 * así que o editor visual converte entre ese texto e unha lista de liñas editable.
 * Se un texto antigo non se pode ler con seguridade, parseScheduleText devolve null
 * e o editor móstrao como texto libre (nunca se perde nada).
 */

export const DAY_LABELS = ['Lun', 'Mar', 'Mér', 'Xov', 'Ven', 'Sáb', 'Dom'] as const;
export const DAY_NAMES = ['Luns', 'Martes', 'Mércores', 'Xoves', 'Venres', 'Sábado', 'Domingo'] as const;
export const ALL_DAYS_TEXT = 'Todos os días';
export const CLOSED_TEXT = 'Pechado';

export type TimeSlot = { open: string; close: string };
export type ScheduleRow = { id: string; days: boolean[]; closed: boolean; slots: TimeSlot[] };

let counter = 0;
const nextId = () => `r${++counter}`;

export const newRow = (days: boolean[] = Array(7).fill(false), slots: TimeSlot[] = [{ open: '13:00', close: '23:00' }]): ScheduleRow => ({
  id: nextId(),
  days,
  closed: false,
  slots,
});

const strip = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const DAY_PREFIXES: Array<[string, number]> = [
  ['lun', 0], ['mon', 0],
  ['mar', 1], ['tue', 1],
  ['mie', 2], ['mer', 2], ['wed', 2],
  ['xov', 3], ['jue', 3], ['thu', 3],
  ['ven', 4], ['vie', 4], ['fri', 4],
  ['sab', 5], ['sat', 5],
  ['dom', 6], ['sun', 6],
];

const dayIndex = (token: string): number | null => {
  const t = strip(token).replace(/\.$/, '');
  if (t.length < 3) return null;
  const hit = DAY_PREFIXES.find(([p]) => t.startsWith(p));
  return hit ? hit[1] : null;
};

const TIME_RANGE = /(\d{1,2})[:.](\d{2})\s*[–—-]\s*(\d{1,2})[:.](\d{2})/g;
const CLOSED_WORD = /\b(pechad[oa]s?|cerrad[oa]s?|closed)\b/i;

const pad = (h: string, m: string) => `${h.padStart(2, '0')}:${m}`;
const validTime = (h: string, m: string) => Number(h) <= 24 && Number(m) <= 59;

const parseDays = (text: string): boolean[] | null => {
  const t = strip(text);
  if (!t) return null;
  if (/^(todos( os dias)?|diario|a diario|todos los dias|every day|daily)$/.test(t)) return Array(7).fill(true);
  const days: boolean[] = Array(7).fill(false);
  const tokens = t.split(/\s*(?:,|\/|\be\b|\by\b|\band\b)\s*/).filter(Boolean);
  if (tokens.length === 0) return null;
  for (const token of tokens) {
    const range = token.split(/\s*[–—-]\s*/).filter(Boolean);
    if (range.length === 1) {
      const d = dayIndex(range[0]);
      if (d === null) return null;
      days[d] = true;
    } else if (range.length === 2) {
      const a = dayIndex(range[0]);
      const b = dayIndex(range[1]);
      if (a === null || b === null) return null;
      for (let i = a; ; i = (i + 1) % 7) {
        days[i] = true;
        if (i === b) break;
      }
    } else {
      return null;
    }
  }
  return days;
};

/** Texto -> liñas. null = non se pode ler con seguridade (editar como texto libre). */
export const parseScheduleText = (text: string): ScheduleRow[] | null => {
  const clean = (text ?? '').trim();
  if (!clean) return [];
  const rows: ScheduleRow[] = [];
  for (const part of clean.split(/\s*\|\s*|\n+/).map((p) => p.trim()).filter(Boolean)) {
    TIME_RANGE.lastIndex = 0;
    const firstTime = TIME_RANGE.exec(part);
    const closedMatch = CLOSED_WORD.exec(part);
    const cut = [firstTime?.index, closedMatch?.index].filter((x): x is number => x !== undefined).sort((a, b) => a - b)[0];
    if (cut === undefined) return null;
    const days = parseDays(part.slice(0, cut));
    if (!days) return null;
    const rest = part.slice(cut);

    if (closedMatch && closedMatch.index === cut) {
      if (rest.replace(CLOSED_WORD, '').trim() !== '') return null;
      rows.push({ id: nextId(), days, closed: true, slots: [{ open: '13:00', close: '23:00' }] });
      continue;
    }
    const slots: TimeSlot[] = [];
    let leftover = rest;
    TIME_RANGE.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = TIME_RANGE.exec(rest)) !== null) {
      if (!validTime(m[1], m[2]) || !validTime(m[3], m[4])) return null;
      slots.push({ open: pad(m[1], m[2]), close: pad(m[3], m[4]) });
      leftover = leftover.replace(m[0], '');
    }
    if (slots.length === 0 || leftover.replace(/[\s,/]|\be\b|\by\b|\band\b/gi, '') !== '') return null;
    rows.push({ id: nextId(), days, closed: false, slots });
  }
  return rows;
};

const formatDays = (days: boolean[]): string => {
  if (days.every(Boolean)) return ALL_DAYS_TEXT;
  const parts: string[] = [];
  let i = 0;
  while (i < 7) {
    if (!days[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < 7 && days[j + 1]) j++;
    parts.push(j > i ? `${DAY_LABELS[i]}–${DAY_LABELS[j]}` : DAY_LABELS[i]);
    i = j + 1;
  }
  return parts.join(', ');
};

export const rowIsComplete = (r: ScheduleRow): boolean =>
  r.days.some(Boolean) && (r.closed || (r.slots.length > 0 && r.slots.every((s) => s.open && s.close)));

/** Liñas -> texto que gardan a configuración e a web (as liñas incompletas ignóranse). */
export const formatScheduleRows = (rows: ScheduleRow[]): string =>
  rows
    .filter(rowIsComplete)
    .map((r) => `${formatDays(r.days)} ${r.closed ? CLOSED_TEXT : r.slots.map((s) => `${s.open}–${s.close}`).join(', ')}`)
    .join(' | ');
