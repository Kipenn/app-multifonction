export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskList {
  id: string;
  name: string;
  color: string;
}

export interface Task {
  id: string;
  title: string;
  listId?: string;
  priority: boolean;
  /** Sous-missions (un seul niveau) */
  subtasks: Subtask[];
  /** Échéance (clé de date AAAA-MM-JJ). Pour une tâche répétée : date de début */
  due?: string;
  /** Heure HH:MM de l'échéance, utilisée par le rappel */
  time?: string;
  /** Notification à l'heure de l'échéance (ou chaque occurrence pour une tâche répétée) */
  remind: boolean;
  /** Tâche répétée chaque semaine ces jours-là (0 = lundi). Tableau vide = tous les jours */
  repeat?: number[];
  /** Habitude alimentée quand on coche la tâche */
  habitId?: string;
  /** Tâche simple : faite ou non */
  done: boolean;
  doneAt?: number;
  /** Tâche répétée : jours où elle a été faite, et quantité ajoutée à l'habitude ce jour-là (0 si déjà remplie) */
  doneDates: Record<string, number>;
  createdAt: string;
}
