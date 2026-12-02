import type { Habit } from './types';

const NBSP = '\u00a0';

export function goalLabel(h: Habit): string {
  const per = h.period === 'day' ? 'jour' : 'semaine';
  if (h.kind === 'count') return `${h.target}${NBSP}${h.unit || 'fois'} par ${per}`;
  if (h.target === 1) return h.period === 'day' ? 'Tous les jours' : 'Une fois par semaine';
  return `${h.target}${NBSP}fois par ${per}`;
}

export function pct(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : `${Math.round(v * 100)}${NBSP}%`;
}
