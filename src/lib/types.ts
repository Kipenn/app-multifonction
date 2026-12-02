export type HabitKind = 'check' | 'count';
export type Period = 'day' | 'week' | 'month';
export type EntryStatus = 'done' | 'missed' | 'postponed';

export interface Habit {
  id: string;
  name: string;
  /** Nom d’icône Lucide (voir lib/icons) */
  icon: string;
  color: string;
  /** check = fait / pas fait ; count = on saisit un nombre */
  kind: HabitKind;
  /** Période de l'objectif */
  period: Period;
  /**
   * Sens de l'objectif : atLeast = habitude à prendre (au moins `target`),
   * atMost = habitude à éviter (au plus `target`, 0 = jamais). Absent = atLeast.
   */
  goal?: 'atLeast' | 'atMost';
  /** Objectif ou limite : nombre de fois (ou quantité) par période */
  target: number;
  /** Incrément du compteur pour les quantités (ex. 1000 pas). Absent = 1. */
  step?: number;
  /** Unité pour les habitudes quantitatives (verres, pages, km...) */
  unit?: string;
  createdAt: string; // clé de date
  archived: boolean;
}

export interface Entry {
  status: EntryStatus;
  /** Nombre de fois / quantité réalisée ce jour-là */
  value: number;
}

/** entries[habitId][dateKey] */
export type Entries = Record<string, Record<string, Entry>>;
