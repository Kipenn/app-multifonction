// Dates manipulées en "clé" locale AAAA-MM-JJ, semaines du lundi au dimanche.

export function toKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(): string {
  return toKey(new Date());
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

/** Lundi de la semaine contenant la date. */
export function weekStart(key: string): string {
  const d = fromKey(key);
  const dow = (d.getDay() + 6) % 7; // 0 = lundi
  d.setDate(d.getDate() - dow);
  return toKey(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);
}

/** Liste des clés de a à b inclus. */
export function range(a: string, b: string): string[] {
  const out: string[] = [];
  for (let k = a; k <= b; k = addDays(k, 1)) out.push(k);
  return out;
}

const fmtLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

export function formatLong(key: string): string {
  const s = fmtLong.format(fromKey(key));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatShort(key: string): string {
  return fmtShort.format(fromKey(key));
}

export function relativeLabel(key: string): string {
  const diff = daysBetween(todayKey(), key);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === -1) return 'Hier';
  if (diff === 1) return 'Demain';
  return formatLong(key);
}

/** Premier jour du mois contenant la date. */
export function monthStart(key: string): string {
  return key.slice(0, 8) + '01';
}

/** Ajoute n mois à un premier jour de mois. */
export function addMonths(start: string, n: number): string {
  const d = fromKey(start);
  return toKey(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

/** Dernier jour du mois contenant la date. */
export function monthEnd(key: string): string {
  return addDays(addMonths(monthStart(key), 1), -1);
}

const fmtMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short' });
export function formatMonth(key: string): string {
  return fmtMonth.format(fromKey(key));
}
