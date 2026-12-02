import type { Habit } from './types';

const NBSP = '\u00a0';

/** Nombre au format français : 7 000 */
export function n(v: number): string {
  return v.toLocaleString('fr-FR').replace(/ /g, NBSP);
}

export function goalLabel(h: Habit): string {
  const per = h.period === 'day' ? 'jour' : h.period === 'week' ? 'semaine' : 'mois';
  const unit = h.kind === 'count' ? h.unit || 'fois' : 'fois';
  if (h.goal === 'atMost') {
    if (h.target === 0) return 'À éviter, jamais';
    return `Au plus ${n(h.target)}${NBSP}${unit} par ${per}`;
  }
  if (h.kind === 'count') return `${n(h.target)}${NBSP}${unit} par ${per}`;
  if (h.target === 1) return h.period === 'day' ? 'Tous les jours' : `Une fois par ${per}`;
  return `${h.target}${NBSP}fois par ${per}`;
}

export function pct(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : `${Math.round(v * 100)}${NBSP}%`;
}
