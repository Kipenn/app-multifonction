import type { Habit } from './types';

export function goalLabel(h: Habit): string {
  const per = h.period === 'day' ? 'jour' : 'semaine';
  if (h.kind === 'count') return `${h.target} ${h.unit || 'fois'} / ${per}`;
  if (h.target === 1) return h.period === 'day' ? 'Tous les jours' : '1 fois / semaine';
  return `${h.target} fois / ${per}`;
}

export function pct(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : `${Math.round(v * 100)} %`;
}
