/** drop = série dégressive : enchaînée avec la précédente, sans repos entre les deux */
export type SetType = 'warmup' | 'normal' | 'drop';
/** reps = on compte des répétitions ; time = on tient une durée (gainage…) */
export type ExerciseKind = 'reps' | 'time';

export interface WSet {
  id: string;
  type: SetType;
  kg: number;
  reps: number;
  /** Durée en secondes, pour les exercices chronométrés */
  sec?: number;
  /** Série validée pendant la séance (toujours false dans un modèle) */
  done: boolean;
}

export interface WExercise {
  id: string;
  name: string;
  /** Absent = reps */
  kind?: ExerciseKind;
  /** Consigne permanente, reprise du modèle (ex. « Descendre sous la parallèle ») */
  note?: string;
  /** Note propre à cette séance (ex. « Le genou ne fait plus mal ») */
  sessionNote?: string;
  /** Repos après chaque série, en secondes (0 = pas de chrono) */
  restSec: number;
  sets: WSet[];
}

export interface Template {
  id: string;
  name: string;
  exercises: WExercise[];
}

export interface Session {
  id: string;
  templateId?: string;
  name: string;
  startedAt: number;
  endedAt?: number;
  exercises: WExercise[];
}

/** Chrono de repos après une série, ou chrono d'effort pendant une série chronométrée */
export interface RestTimer {
  exerciseId: string;
  setId: string;
  /** Horodatage de fin : le chrono reste juste après mise en arrière-plan ou rechargement */
  endsAt: number;
  durationSec: number;
}
