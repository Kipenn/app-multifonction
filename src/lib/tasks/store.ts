import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid } from '../uid';
import { todayKey } from '../dates';
import { useStore } from '../store';
import type { Task, TaskList } from './types';

export type TaskDraft = Omit<Task, 'id' | 'createdAt' | 'done' | 'doneAt' | 'doneDates'>;

interface State {
  tasks: Task[];
  lists: TaskList[];
  addTask: (t: TaskDraft) => void;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  /** Coche / décoche. Tâche répétée : l'occurrence du jour `date` (et l'habitude liée) */
  toggleTask: (id: string, date?: string) => void;
  toggleSub: (taskId: string, subId: string) => void;
  addSub: (taskId: string, title: string) => void;
  addList: (name: string) => string;
  renameList: (id: string, name: string) => void;
  deleteList: (id: string) => void;
  importTasks: (data: { tasks: Task[]; lists: TaskList[] }) => void;
}

export const LIST_COLORS = ['#d6a04a', '#6aa6d6', '#4cc38a', '#c77dba', '#e07a5f', '#9a948a'];

/**
 * Coche la tâche liée dans l'habitude : +1 (ou +pas pour une quantité) ce jour-là.
 * Si l'habitude est déjà remplie ce jour-là, on ne compte pas en double : renvoie 0.
 */
function feedHabit(habitId: string | undefined, date: string): number {
  if (!habitId) return 0;
  const { habits, entries, addValue } = useStore.getState();
  const h = habits.find((x) => x.id === habitId);
  if (!h) return 0;
  const e = entries[h.id]?.[date];
  const value = e?.status === 'done' ? e.value : 0;
  if (h.kind === 'check' && value > 0) return 0;
  const amount = h.kind === 'count' ? h.step ?? 1 : 1;
  addValue(h.id, date, amount);
  return amount;
}

function unfeedHabit(habitId: string | undefined, date: string, amount: number) {
  if (!habitId || !amount) return;
  if (useStore.getState().habits.some((h) => h.id === habitId)) useStore.getState().addValue(habitId, date, -amount);
}

export const useTasks = create<State>()(
  persist(
    (set, get) => ({
      tasks: [],
      lists: [],

      addTask: (t) =>
        set((s) => ({ tasks: [...s.tasks, { ...t, id: uid(), createdAt: todayKey(), done: false, doneDates: {} }] })),
      updateTask: (id, patch) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),
      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),

      toggleTask: (id, date = todayKey()) => {
        const t = get().tasks.find((x) => x.id === id);
        if (!t) return;
        if (t.repeat) {
          const doneDates = { ...t.doneDates };
          if (date in doneDates) {
            unfeedHabit(t.habitId, date, doneDates[date]);
            delete doneDates[date];
          } else doneDates[date] = feedHabit(t.habitId, date);
          get().updateTask(id, { doneDates });
          return;
        }
        // Tâche simple liée : comptée le jour où on la coche
        if (!t.done) {
          const added = feedHabit(t.habitId, date);
          get().updateTask(id, { done: true, doneAt: Date.now(), doneDates: { [date]: added } });
        } else {
          for (const [d, amount] of Object.entries(t.doneDates)) unfeedHabit(t.habitId, d, amount);
          get().updateTask(id, { done: false, doneAt: undefined, doneDates: {} });
        }
      },

      toggleSub: (taskId, subId) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === taskId ? { ...t, subtasks: t.subtasks.map((x) => (x.id === subId ? { ...x, done: !x.done } : x)) } : t,
          ),
        })),
      addSub: (taskId, title) =>
        set((s) => ({
          tasks: s.tasks.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, { id: uid(), title, done: false }] } : t)),
        })),

      addList: (name) => {
        const id = uid();
        set((s) => ({ lists: [...s.lists, { id, name, color: LIST_COLORS[s.lists.length % LIST_COLORS.length] }] }));
        return id;
      },
      renameList: (id, name) => set((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, name } : l)) })),
      deleteList: (id) =>
        set((s) => ({
          lists: s.lists.filter((l) => l.id !== id),
          tasks: s.tasks.map((t) => (t.listId === id ? { ...t, listId: undefined } : t)),
        })),
      importTasks: (data) => set({ tasks: data.tasks, lists: data.lists }),
    }),
    { name: 'multi-tasks-v1', version: 0 },
  ),
);
