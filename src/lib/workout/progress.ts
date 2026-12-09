import type { Session, WExercise, WSet } from './types';

/** Mesures suivies par séance pour un exercice. */
export type Metric = 'e1rm' | 'maxKg' | 'volume' | 'maxReps' | 'totalReps' | 'maxSec';

export const METRIC_LABEL: Record<Metric, string> = {
  e1rm: '1RM estimé',
  maxKg: 'Charge max',
  volume: 'Volume',
  maxReps: 'Reps max',
  totalReps: 'Reps totales',
  maxSec: 'Durée max',
};

/** Unité affichée pour chaque mesure ('s' : formatée en minutes:secondes) */
export const METRIC_UNIT: Record<Metric, 'kg' | 'reps' | 's'> = {
  e1rm: 'kg', maxKg: 'kg', volume: 'kg', maxReps: 'reps', totalReps: 'reps', maxSec: 's',
};

export interface Point {
  t: number;
  sessionId: string;
  values: Record<Metric, number>;
  /** Meilleure série de la séance (pour le détail) */
  best: WSet | null;
}

export interface ExerciseProgress {
  key: string;
  name: string;
  /** reps avec charge, au poids du corps, ou chronométré */
  type: 'weighted' | 'bodyweight' | 'timed';
  points: Point[];
  metrics: Metric[];
}

export const keyOf = (name: string) => name.trim().toLowerCase();

/** 1RM estimé (Epley) : charge × (1 + reps / 30). Une seule rep = la charge elle-même. */
export const epley = (kg: number, reps: number) => (reps <= 0 || kg <= 0 ? 0 : reps === 1 ? kg : kg * (1 + reps / 30));

function pointOf(s: Session, e: WExercise): Point {
  const sets = e.sets.filter((x) => x.done);
  const work = sets.filter((x) => x.type !== 'warmup');
  const v: Record<Metric, number> = { e1rm: 0, maxKg: 0, volume: 0, maxReps: 0, totalReps: 0, maxSec: 0 };
  let best: WSet | null = null;
  let bestScore = -1;
  for (const x of sets) v.volume += x.kg * x.reps;
  for (const x of work) {
    const r = epley(x.kg, x.reps);
    v.e1rm = Math.max(v.e1rm, r);
    v.maxKg = Math.max(v.maxKg, x.kg);
    v.maxReps = Math.max(v.maxReps, x.reps);
    v.totalReps += x.reps;
    v.maxSec = Math.max(v.maxSec, x.sec ?? 0);
    const score = e.kind === 'time' ? (x.sec ?? 0) * 1000 + x.kg : r || x.reps;
    if (score > bestScore) { bestScore = score; best = x; }
  }
  v.e1rm = Math.round(v.e1rm * 10) / 10;
  return { t: s.startedAt, sessionId: s.id, values: v, best };
}

/** Progression de chaque exercice déjà fait, le plus récent en premier. */
export function allProgress(history: Session[]): ExerciseProgress[] {
  const map = new Map<string, ExerciseProgress>();
  // history est du plus récent au plus ancien : on parcourt à l'envers pour des points chronologiques
  for (let i = history.length - 1; i >= 0; i--) {
    const s = history[i];
    for (const e of s.exercises) {
      if (!e.sets.some((x) => x.done)) continue;
      const key = keyOf(e.name);
      let p = map.get(key);
      if (!p) {
        p = { key, name: e.name.trim(), type: 'weighted', points: [], metrics: [] };
        map.set(key, p);
      }
      p.name = e.name.trim();
      if (e.kind === 'time') p.type = 'timed';
      // Plusieurs fois le même exercice dans une séance : on garde la meilleure
      const pt = pointOf(s, e);
      const same = p.points.find((x) => x.sessionId === s.id);
      if (same) {
        for (const m of Object.keys(pt.values) as Metric[]) {
          same.values[m] = m === 'volume' || m === 'totalReps' ? same.values[m] + pt.values[m] : Math.max(same.values[m], pt.values[m]);
        }
      } else p.points.push(pt);
    }
  }
  for (const p of map.values()) {
    if (p.type !== 'timed' && p.points.every((x) => x.values.maxKg === 0)) p.type = 'bodyweight';
    p.metrics =
      p.type === 'timed' ? ['maxSec'] :
      p.type === 'bodyweight' ? ['maxReps', 'totalReps'] :
      ['e1rm', 'maxKg', 'volume'];
  }
  return [...map.values()].sort((a, b) => b.points[b.points.length - 1].t - a.points[a.points.length - 1].t);
}

/** Record d'une mesure et date à laquelle il a été atteint */
export function record(p: ExerciseProgress, m: Metric): { value: number; t: number } | null {
  let out: { value: number; t: number } | null = null;
  for (const x of p.points) if (x.values[m] > 0 && (!out || x.values[m] > out.value)) out = { value: x.values[m], t: x.t };
  return out;
}
