import { uid } from '../uid';
import type { SetType, WExercise, WSet } from './types';

/** Opérations pures sur une liste d'exercices, partagées par la séance et l'éditeur de modèle. */

export const DEFAULT_REST = 120;

export const newSet = (type: SetType = 'normal', kg = 0, reps = 0): WSet => ({ id: uid(), type, kg, reps, done: false });

export const newExercise = (name: string): WExercise => ({
  id: uid(), name, restSec: DEFAULT_REST, sets: [newSet(), newSet(), newSet()],
});

/** Copie avec de nouveaux identifiants et séries non validées */
export const cloneExercises = (list: WExercise[], keepSessionNote = false): WExercise[] =>
  list.map((e) => ({
    ...e,
    id: uid(),
    sessionNote: keepSessionNote ? e.sessionNote : undefined,
    sets: e.sets.map((s) => ({ ...s, id: uid(), done: false })),
  }));

export const updateEx = (list: WExercise[], id: string, fn: (e: WExercise) => WExercise) =>
  list.map((e) => (e.id === id ? fn(e) : e));

export const moveEx = (list: WExercise[], id: string, dir: -1 | 1) => {
  const out = [...list];
  const i = out.findIndex((e) => e.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= out.length) return list;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
};

/** Ajoute une série qui reprend la charge et les reps de la dernière */
export const addSet = (e: WExercise): WExercise => {
  const last = e.sets[e.sets.length - 1];
  return { ...e, sets: [...e.sets, newSet('normal', last?.kg ?? 0, last?.reps ?? 0)] };
};

export const patchSet = (e: WExercise, setId: string, patch: Partial<WSet>): WExercise => ({
  ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
});

export const removeSet = (e: WExercise, setId: string): WExercise => ({
  ...e, sets: e.sets.filter((s) => s.id !== setId),
});

/** Rang de la série parmi celles du même type (0 pour le premier échauffement, etc.) */
export const rankInType = (e: WExercise, setId: string): number => {
  const s = e.sets.find((x) => x.id === setId);
  if (!s) return -1;
  return e.sets.filter((x) => x.type === s.type).findIndex((x) => x.id === setId);
};

export const volume = (list: WExercise[]) =>
  list.reduce((t, e) => t + e.sets.reduce((u, s) => u + (s.done ? s.kg * s.reps : 0), 0), 0);

export const doneSets = (list: WExercise[]) =>
  list.reduce((t, e) => t + e.sets.filter((s) => s.done).length, 0);
