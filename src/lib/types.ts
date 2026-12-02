export type HabitKind = 'check' | 'count';
export type Period = 'day' | 'week';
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
  /** Objectif : nombre de fois (ou quantité) à atteindre par période */
  target: number;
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
