import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid } from '../uid';
import { cloneExercises, restsAfter } from './ops';
import { LIBRARY_NAMES } from './library';
import type { RestTimer, Session, Template, WExercise, WSet } from './types';

interface State {
  templates: Template[];
  /** Séances terminées, la plus récente en premier */
  history: Session[];
  active: Session | null;
  rest: RestTimer | null;
  /** Chrono d'effort d'une série chronométrée en cours */
  work: RestTimer | null;

  saveTemplate: (t: Template) => void;
  deleteTemplate: (id: string) => void;

  startSession: (templateId?: string) => void;
  /** Modifie les exercices de la séance en cours */
  editActive: (fn: (list: WExercise[]) => WExercise[]) => void;
  toggleSet: (exerciseId: string, setId: string) => void;
  /** Lance le chrono d'effort d'une série chronométrée */
  startWork: (exerciseId: string, setId: string) => void;
  /** Fin du chrono d'effort : valide la série avec la durée tenue, puis lance le repos */
  completeWork: (early?: boolean) => void;
  adjustRest: (deltaSec: number) => void;
  clearRest: () => void;
  /** Termine la séance ; renvoie la séance enregistrée (ou null si rien n'était validé) */
  finishSession: () => Session | null;
  discardSession: () => void;
  deleteSession: (id: string) => void;
}

export const useWorkout = create<State>()(
  persist(
    (set, get) => ({
      templates: [],
      history: [],
      active: null,
      rest: null,
      work: null,

      saveTemplate: (t) =>
        set((s) => ({
          templates: s.templates.some((x) => x.id === t.id)
            ? s.templates.map((x) => (x.id === t.id ? t : x))
            : [...s.templates, t],
        })),
      deleteTemplate: (id) => set((s) => ({ templates: s.templates.filter((t) => t.id !== id) })),

      startSession: (templateId) => {
        const t = get().templates.find((x) => x.id === templateId);
        set({
          active: {
            id: uid(),
            templateId: t?.id,
            name: t?.name ?? 'Séance libre',
            startedAt: Date.now(),
            exercises: t ? cloneExercises(t.exercises) : [],
          },
          rest: null,
          work: null,
        });
      },

      editActive: (fn) =>
        set((s) => {
          if (!s.active) return s;
          const exercises = fn(s.active.exercises);
          // Le chrono suit sa série : si elle a disparu, on l'arrête
          const r = s.rest;
          const alive = (t: RestTimer | null) =>
            t && exercises.some((e) => e.id === t.exerciseId && e.sets.some((x) => x.id === t.setId)) ? t : null;
          return { active: { ...s.active, exercises }, rest: alive(r), work: alive(s.work) };
        }),

      toggleSet: (exerciseId, setId) =>
        set((s) => {
          if (!s.active) return s;
          let rest = s.rest;
          const exercises = s.active.exercises.map((e) => {
            if (e.id !== exerciseId) return e;
            return {
              ...e,
              sets: e.sets.map((x): WSet => {
                if (x.id !== setId) return x;
                const done = !x.done;
                if (done && restsAfter(e, setId)) {
                  rest = { exerciseId, setId, endsAt: Date.now() + e.restSec * 1000, durationSec: e.restSec };
                } else if (!done && rest?.setId === setId) {
                  rest = null;
                }
                return { ...x, done };
              }),
            };
          });
          const work = s.work?.setId === setId ? null : s.work;
          return { active: { ...s.active, exercises }, rest, work };
        }),

      startWork: (exerciseId, setId) =>
        set((s) => {
          const e = s.active?.exercises.find((x) => x.id === exerciseId);
          const x = e?.sets.find((y) => y.id === setId);
          if (!e || !x || !x.sec) return s;
          return { work: { exerciseId, setId, endsAt: Date.now() + x.sec * 1000, durationSec: x.sec }, rest: null };
        }),

      completeWork: (early = false) => {
        const w = get().work;
        if (!w) return;
        const held = early ? Math.max(1, Math.round(w.durationSec - (w.endsAt - Date.now()) / 1000)) : w.durationSec;
        // Le repos part de la fin réelle du minuteur, même si l'app était en veille à ce moment-là
        const from = early ? Date.now() : w.endsAt;
        set((s) => {
          if (!s.active) return { work: null };
          let rest: RestTimer | null = s.rest;
          const exercises = s.active.exercises.map((e) => {
            if (e.id !== w.exerciseId) return e;
            if (restsAfter(e, w.setId)) rest = { exerciseId: e.id, setId: w.setId, endsAt: from + e.restSec * 1000, durationSec: e.restSec };
            return { ...e, sets: e.sets.map((x) => (x.id === w.setId ? { ...x, sec: held, done: true } : x)) };
          });
          return { active: { ...s.active, exercises }, work: null, rest };
        });
      },

      adjustRest: (delta) =>
        set((s) => {
          if (!s.rest) return s;
          const endsAt = s.rest.endsAt + delta * 1000;
          if (endsAt <= Date.now()) return { rest: null };
          return { rest: { ...s.rest, endsAt, durationSec: Math.max(1, s.rest.durationSec + delta) } };
        }),
      clearRest: () => set({ rest: null }),

      finishSession: () => {
        const a = get().active;
        if (!a) return null;
        const exercises = a.exercises
          .map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) }))
          .filter((e) => e.sets.length > 0);
        if (exercises.length === 0) {
          set({ active: null, rest: null, work: null });
          return null;
        }
        const done: Session = { ...a, endedAt: Date.now(), exercises };
        set((s) => ({ history: [done, ...s.history], active: null, rest: null, work: null }));
        return done;
      },
      discardSession: () => set({ active: null, rest: null, work: null }),
      deleteSession: (id) => set((s) => ({ history: s.history.filter((h) => h.id !== id) })),
    }),
    { name: 'multi-workout-v1', version: 0 },
  ),
);

/** Dernière exécution connue de chaque exercice, par nom (insensible à la casse) */
export function lastByName(history: Session[]): Map<string, WExercise> {
  const map = new Map<string, WExercise>();
  for (const s of history) {
    for (const e of s.exercises) {
      const key = e.name.trim().toLowerCase();
      if (!map.has(key)) map.set(key, e);
    }
  }
  return map;
}

/** Noms d'exercices déjà utilisés et ceux de la bibliothèque, pour l'autocomplétion */
export function knownNames(templates: Template[], history: Session[]): string[] {
  const seen = new Map<string, string>();
  const names = [...templates.flatMap((t) => t.exercises), ...history.flatMap((s) => s.exercises)].map((e) => e.name);
  for (const name of [...names, ...LIBRARY_NAMES]) {
    const key = name.trim().toLowerCase();
    if (key && !seen.has(key)) seen.set(key, name.trim());
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b, 'fr'));
}
