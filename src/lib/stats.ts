import type { Entries, Entry, Habit } from './types';
import { addDays, range, todayKey, weekStart } from './dates';

export function getEntry(entries: Entries, habitId: string, date: string): Entry | undefined {
  return entries[habitId]?.[date];
}

/** Valeur comptée pour un jour (0 si pas fait / reporté / non rempli). */
export function dayValue(e: Entry | undefined): number {
  if (!e || e.status !== 'done') return 0;
  return e.value;
}

/** Somme réalisée sur la période qui contient `date`. */
export function periodProgress(habit: Habit, entries: Entries, date: string): number {
  if (habit.period === 'day') return dayValue(getEntry(entries, habit.id, date));
  const start = weekStart(date);
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += dayValue(getEntry(entries, habit.id, addDays(start, i)));
  return sum;
}

export type PeriodResult = 'success' | 'fail' | 'postponed' | 'pending';

/**
 * Résultat d'un jour pour une habitude quotidienne.
 * - success : objectif atteint
 * - postponed : marqué « je le ferai demain » (neutre, ne casse pas la série)
 * - pending : aujourd'hui pas encore atteint, ou futur
 * - fail : jour passé non atteint
 */
export function dayResult(habit: Habit, entries: Entries, date: string): PeriodResult {
  const e = getEntry(entries, habit.id, date);
  if (dayValue(e) >= habit.target) return 'success';
  if (e?.status === 'postponed') return 'postponed';
  if (date >= todayKey()) return 'pending';
  return 'fail';
}

export function weekResult(habit: Habit, entries: Entries, ws: string): PeriodResult {
  if (periodProgress(habit, entries, ws) >= habit.target) return 'success';
  if (addDays(ws, 6) >= todayKey()) return 'pending';
  return 'fail';
}

/** Score 0..1 d'une habitude sur une semaine donnée (null si pas active). */
export function weekScore(habit: Habit, entries: Entries, ws: string): number | null {
  const we = addDays(ws, 6);
  const today = todayKey();
  if (we < habit.createdAt || ws > today) return null;
  if (habit.period === 'week') {
    return Math.min(1, periodProgress(habit, entries, ws) / habit.target);
  }
  let ok = 0;
  let total = 0;
  for (const d of range(ws, we)) {
    if (d < habit.createdAt || d > today) continue;
    const r = dayResult(habit, entries, d);
    // Reporté = neutre ; aujourd'hui non terminé = pas encore compté
    if (r === 'postponed' || r === 'pending') continue;
    total++;
    if (r === 'success') ok++;
  }
  return total === 0 ? null : ok / total;
}

/** Série actuelle (en jours ou en semaines selon la période). */
export function currentStreak(habit: Habit, entries: Entries): number {
  const today = todayKey();
  let streak = 0;
  if (habit.period === 'day') {
    let d = today;
    if (dayResult(habit, entries, d) !== 'success') d = addDays(d, -1);
    while (d >= habit.createdAt) {
      const r = dayResult(habit, entries, d);
      if (r === 'success') streak++;
      else if (r !== 'postponed') break;
      d = addDays(d, -1);
    }
  } else {
    let ws = weekStart(today);
    if (weekResult(habit, entries, ws) !== 'success') ws = addDays(ws, -7);
    while (addDays(ws, 6) >= habit.createdAt) {
      if (weekResult(habit, entries, ws) !== 'success') break;
      streak++;
      ws = addDays(ws, -7);
    }
  }
  return streak;
}

export function bestStreak(habit: Habit, entries: Entries): number {
  const today = todayKey();
  let best = 0;
  let cur = 0;
  if (habit.period === 'day') {
    for (const d of range(habit.createdAt, today)) {
      const r = dayResult(habit, entries, d);
      if (r === 'success') best = Math.max(best, ++cur);
      else if (r === 'fail') cur = 0;
    }
  } else {
    for (let ws = weekStart(habit.createdAt); ws <= today; ws = addDays(ws, 7)) {
      const r = weekResult(habit, entries, ws);
      if (r === 'success') best = Math.max(best, ++cur);
      else if (r === 'fail') cur = 0;
    }
  }
  return best;
}

/** Taux de réussite sur les N derniers jours (périodes terminées + période en cours si réussie). */
export function successRate(habit: Habit, entries: Entries, days: number): number | null {
  const today = todayKey();
  const from = addDays(today, -(days - 1));
  let ok = 0;
  let total = 0;
  if (habit.period === 'day') {
    for (const d of range(from > habit.createdAt ? from : habit.createdAt, today)) {
      const r = dayResult(habit, entries, d);
      if (r === 'success') { ok++; total++; }
      else if (r === 'fail') total++;
    }
  } else {
    for (let ws = weekStart(from); ws <= today; ws = addDays(ws, 7)) {
      if (addDays(ws, 6) < habit.createdAt) continue;
      const r = weekResult(habit, entries, ws);
      if (r === 'success') { ok++; total++; }
      else if (r === 'fail') total++;
    }
  }
  return total === 0 ? null : ok / total;
}

export function countPostponed(habit: Habit, entries: Entries, days: number): number {
  const from = addDays(todayKey(), -(days - 1));
  return Object.entries(entries[habit.id] ?? {}).filter(
    ([d, e]) => d >= from && e.status === 'postponed',
  ).length;
}

/** Score global par semaine (moyenne des habitudes actives) sur les N dernières semaines. */
export function globalWeekly(habits: Habit[], entries: Entries, weeks: number) {
  const out: { week: string; score: number | null }[] = [];
  const cur = weekStart(todayKey());
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(cur, -7 * i);
    const scores = habits
      .map((h) => weekScore(h, entries, ws))
      .filter((s): s is number => s !== null);
    out.push({ week: ws, score: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null });
  }
  return out;
}

/** Part des habitudes quotidiennes réussies, jour par jour. */
export function globalDaily(habits: Habit[], entries: Entries, days: number) {
  const today = todayKey();
  const daily = habits.filter((h) => h.period === 'day');
  return range(addDays(today, -(days - 1)), today).map((d) => {
    let ok = 0;
    let total = 0;
    for (const h of daily) {
      if (d < h.createdAt) continue;
      const r = dayResult(h, entries, d);
      if (r === 'success') { ok++; total++; }
      else if (r === 'fail') total++;
      else if (r === 'pending' && d === today) total++;
    }
    return { date: d, score: total ? ok / total : null };
  });
}
