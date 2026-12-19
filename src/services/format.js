// Small helpers for showing dates, times and labels.

export const pad = (n) => String(n).padStart(2, '0');

/** Today's date as yyyy-mm-dd in the browser's local time. */
export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "2026-12-18T08:00:00" -> Date (treated as local time, like the server sends it). */
export function parseLocal(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const [d, t = '00:00:00'] = String(value).split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [h, min, s] = t.split(':').map((x) => parseInt(x, 10) || 0);
  return new Date(y, m - 1, day, h, min, s);
}

export function fmtTime(value) {
  const d = parseLocal(value);
  return d ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
}

export function fmtDate(value) {
  const d = parseLocal(value);
  return d ? d.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

export function fmtDateTime(value) {
  const d = parseLocal(value);
  return d ? `${fmtDate(d)}, ${fmtTime(d)}` : '—';
}

export function ageFrom(dob) {
  const d = parseLocal(dob);
  if (!d) return '';
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
  return age;
}

/** "AFTER_FOOD" -> "After food" */
export function label(value) {
  if (!value) return '—';
  const s = String(value).replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function initials(name = '') {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

export function minutesUntil(value) {
  const d = parseLocal(value);
  return d ? Math.round((d.getTime() - Date.now()) / 60000) : 0;
}

/** Text for a reminder: "in 12 min", "now", "18 min late" */
export function dueText(value) {
  const m = minutesUntil(value);
  if (m > 0) return `in ${m} min`;
  if (m === 0) return 'now';
  return `${-m} min late`;
}
