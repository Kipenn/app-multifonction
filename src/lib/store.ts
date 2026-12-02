import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Entries, Entry, Habit } from './types';
import { todayKey } from './dates';
import { HABIT_COLORS, LEGACY_COLORS, LEGACY_EMOJI } from './icons';

interface State {
  habits: Habit[];
  entries: Entries;
  addHabit: (h: Omit<Habit, 'id' | 'createdAt' | 'archived'>) => void;
  updateHabit: (id: string, patch: Partial<Habit>) => void;
  deleteHabit: (id: string) => void;
  moveHabit: (id: string, dir: -1 | 1) => void;
  setEntry: (habitId: string, date: string, entry: Entry | null) => void;
  importData: (data: { habits: Habit[]; entries: Entries }) => void;
  reset: () => void;
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const useStore = create<State>()(
  persist(
    (set) => ({
      habits: [],
      entries: {},
      addHabit: (h) =>
        set((s) => ({
          habits: [...s.habits, { ...h, id: uid(), createdAt: todayKey(), archived: false }],
        })),
      updateHabit: (id, patch) =>
        set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) })),
      deleteHabit: (id) =>
        set((s) => {
          const entries = { ...s.entries };
          delete entries[id];
          return { habits: s.habits.filter((h) => h.id !== id), entries };
        }),
      moveHabit: (id, dir) =>
        set((s) => {
          const list = [...s.habits];
          const i = list.findIndex((h) => h.id === id);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= list.length) return s;
          [list[i], list[j]] = [list[j], list[i]];
          return { habits: list };
        }),
      setEntry: (habitId, date, entry) =>
        set((s) => {
          const forHabit = { ...(s.entries[habitId] ?? {}) };
          if (entry) forHabit[date] = entry;
          else delete forHabit[date];
          return { entries: { ...s.entries, [habitId]: forHabit } };
        }),
      importData: (data) => set({ habits: data.habits, entries: data.entries }),
      reset: () => set({ habits: [], entries: {} }),
    }),
    {
      name: 'multi-habits-v1',
      version: 2,
      // v0 : habitudes avec émoji et couleurs vives -> icône Lucide et tons doux
      migrate: (persisted, version) => {
        const st = persisted as { habits: (Habit & { emoji?: string })[]; entries: Entries };
        if (version < 1) {
          st.habits = st.habits.map(({ emoji, ...h }) => {
            const ci = LEGACY_COLORS.indexOf(h.color);
            return {
              ...h,
              icon: h.icon ?? LEGACY_EMOJI[emoji ?? ''] ?? 'heart',
              color: ci >= 0 ? HABIT_COLORS[ci] : h.color,
            };
          });
        }
        if (version < 2) {
          // Le sens « à éviter » est remplacé par un objectif à 0 (aucun écart toléré)
          st.habits = st.habits.map((h) => {
            const { goal, ...rest } = h as Habit & { goal?: string };
            return goal === 'atMost' ? { ...rest, target: 0 } : rest;
          });
        }
        return st as unknown as State;
      },
    },
  ),
);
