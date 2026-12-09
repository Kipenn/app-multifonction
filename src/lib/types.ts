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
  /** Objectif : au moins `target` par période. 0 = habitude à éviter (jamais, aucun écart toléré) */
  target: number;
  /** Incrément du compteur pour les quantités (ex. 1000 pas). Absent = 1. */
  step?: number;
  /** Unité pour les habitudes quantitatives (verres, pages, km...) */
  unit?: string;
  /** Rappel par notification : heure locale HH:MM et jours (0 = lundi). Jours vides = tous les jours */
  reminder?: { time: string; days: number[] };
  /** Habitude ajoutée par le raccourci « Ajout rapide » de l'icône (une seule à la fois) */
  shortcut?: boolean;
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

/** Bilan quotidien : une notification à heure fixe pour remplir les habitudes du jour */
export interface ReviewSetting {
  enabled: boolean;
  /** Heure locale HH:MM */
  time: string;
}
