import { daysBetween, formatShort, fromKey, toKey } from '../dates';
import type { Task } from './types';

export const DAY_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
export const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** 0 = lundi */
export const dow = (date: string) => (fromKey(date).getDay() + 6) % 7;

/** Une tâche répétée tombe-t-elle ce jour-là ? */
export function occursOn(t: Task, date: string): boolean {
  if (!t.repeat) return false;
  if (date < (t.due ?? t.createdAt)) return false;
  return t.repeat.length === 0 || t.repeat.includes(dow(date));
}

export function isDoneOn(t: Task, date: string): boolean {
  return t.repeat ? date in t.doneDates : t.done;
}

const doneToday = (t: Task, today: string) => t.done && t.doneAt !== undefined && toKey(new Date(t.doneAt)) === today;

/**
 * Tâches du jour : en retard ou dues aujourd'hui, répétitions du jour,
 * et celles cochées aujourd'hui (pour qu'elles ne disparaissent pas d'un coup).
 */
export function tasksForDay(tasks: Task[], today: string): Task[] {
  return sortTasks(
    tasks.filter((t) =>
      t.repeat
        ? occursOn(t, today) || today in t.doneDates
        : (!t.done && t.due !== undefined && t.due <= today) || doneToday(t, today),
    ),
    today,
  );
}

/** À faire d'abord, puis prioritaires, puis par échéance et heure */
export function sortTasks(list: Task[], today: string): Task[] {
  const key = (t: Task) => [
    isDoneOn(t, today) ? 1 : 0,
    t.priority ? 0 : 1,
    t.repeat ? today : t.due ?? '9999',
    t.time ?? '99',
  ].join('|');
  return [...list].sort((a, b) => key(a).localeCompare(key(b)));
}

export function repeatLabel(days: number[]): string {
  if (days.length === 0 || days.length === 7) return 'Tous les jours';
  if (days.length === 5 && days.every((d) => d < 5)) return 'En semaine';
  if (days.length === 1) return `Chaque ${DAY_NAMES[days[0]]}`;
  return `Chaque ${days.map((d) => DAY_NAMES[d].slice(0, 3)).join(', ')}`;
}

export const timeLabel = (t: string) => t.replace(':', ' h ');

/** « En retard · 3 déc. », « Demain · 18 h 00 », « Chaque mardi » */
export function dueLabel(t: Task, today: string): { text: string; late: boolean } | null {
  const time = t.time ? ` · ${timeLabel(t.time)}` : '';
  if (t.repeat) return { text: repeatLabel(t.repeat) + time, late: false };
  if (!t.due) return null;
  const diff = daysBetween(today, t.due);
  if (diff < 0 && !t.done) return { text: `En retard · ${formatShort(t.due)}`, late: true };
  const day = diff === 0 ? 'Aujourd’hui' : diff === 1 ? 'Demain' : formatShort(t.due);
  return { text: day + time, late: false };
}

export const subProgress = (t: Task) => ({ done: t.subtasks.filter((s) => s.done).length, total: t.subtasks.length });
