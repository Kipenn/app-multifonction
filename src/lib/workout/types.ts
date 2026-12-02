export type SetType = 'warmup' | 'normal';

export interface WSet {
  id: string;
  type: SetType;
  kg: number;
  reps: number;
  /** Série validée pendant la séance (toujours false dans un modèle) */
  done: boolean;
}

export interface WExercise {
  id: string;
  name: string;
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

export interface RestTimer {
  exerciseId: string;
  setId: string;
  /** Horodatage de fin : le chrono reste juste après mise en arrière-plan ou rechargement */
  endsAt: number;
  durationSec: number;
}
