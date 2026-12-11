/**
 * Ajouts rapides hors de l'app.
 * - Raccourci de l'icône (appui long) : ouvre `?quick=1`, l'app ajoute un pas à l'habitude marquée « raccourci ».
 * - Bouton « +25 cl » des notifications : le service worker (public/push-sw.js) ne peut pas lire
 *   le stockage de l'app. On partage donc une petite base IndexedDB :
 *     snapshot : état du jour des habitudes quantitatives, pour afficher le total dans la notification
 *     queue    : ajouts faits depuis une notification, appliqués par l'app à sa prochaine ouverture
 * Le même instantané sert au bilan du jour : la notification liste les habitudes pas encore remplies.
 */
import { useEffect, useState } from 'react';
import { useStore } from './store';
import { todayKey } from './dates';
import { n } from './format';
import { getEntry, goalMet, isAvoid, periodProgress } from './stats';
import type { Habit } from './types';

const DB = 'multi-quick';
const STORE = 'kv';

export interface QuickItem { habitId: string; date: string; amount: number }
export interface Snapshot {
  date: string;
  habits: Record<string, { step: number; unit: string; target: number; value: number }>;
  /** Bilan : habitudes du jour encore à remplir, et toutes (si l'instantané date d'un autre jour) */
  review: { pending: string[]; all: string[] };
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function put(key: string, value: unknown) {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/** Lit et vide la file en une seule transaction (le service worker peut y écrire en même temps) */
async function takeQueue(): Promise<QuickItem[]> {
  const db = await open();
  const items = await new Promise<QuickItem[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const st = tx.objectStore(STORE);
    let out: QuickItem[] = [];
    const req = st.get('queue');
    req.onsuccess = () => {
      out = (req.result as QuickItem[] | undefined) ?? [];
      if (out.length) st.delete('queue');
    };
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return items;
}

export function snapshotOf(habits: Habit[], entries: ReturnType<typeof useStore.getState>['entries']): Snapshot {
  const date = todayKey();
  const out: Snapshot = { date, habits: {}, review: { pending: [], all: [] } };
  for (const h of habits) {
    if (h.archived || h.createdAt > date) continue;
    out.review.all.push(h.name);
    if (needsInput(h, entries, date)) out.review.pending.push(h.name);
  }
  for (const h of habits) {
    if (h.archived || h.kind !== 'count' || h.target === 0) continue;
    const e = entries[h.id]?.[date];
    out.habits[h.id] = {
      step: h.step ?? 1,
      unit: h.unit || 'fois',
      target: h.period === 'day' ? h.target : 0,
      value: e?.status === 'done' ? e.value : 0,
    };
  }
  return out;
}

/** Rien saisi aujourd'hui et objectif de la période pas encore atteint (à éviter : pas encore confirmé) */
function needsInput(h: Habit, entries: ReturnType<typeof useStore.getState>['entries'], date: string): boolean {
  if (getEntry(entries, h.id, date)) return false;
  return isAvoid(h) || !goalMet(h, periodProgress(h, entries, date));
}

async function drain() {
  const items = await takeQueue().catch(() => []);
  const { habits, addValue } = useStore.getState();
  for (const it of items) if (habits.some((h) => h.id === it.habitId)) addValue(it.habitId, it.date, it.amount);
}

export function quickLabel(h: Habit, value: number): string {
  const unit = h.unit || 'fois';
  const total = h.period === 'day' ? `${n(value)}/${n(h.target)} ${unit}` : `${n(value)} ${unit} aujourd’hui`;
  return `+${n(h.step ?? 1)} ${unit} · ${h.name} ${total}`;
}

// Le raccourci ne doit compter qu'une fois, même si React monte l'app deux fois (StrictMode)
let shortcutHandled = false;

/** Branche les ajouts rapides ; renvoie le message à afficher après un raccourci */
export function useQuickActions(): [string | null, () => void] {
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => drain().then(() => {
      const s = useStore.getState();
      return put('snapshot', snapshotOf(s.habits, s.entries));
    }).catch(() => undefined);

    // 2. Raccourci de l'icône, après la file pour afficher le bon total
    const shortcut = () => {
      if (!new URLSearchParams(location.search).has('quick') || shortcutHandled) return;
      shortcutHandled = true;
      history.replaceState(null, '', location.pathname);
      const { habits, entries, addValue } = useStore.getState();
      const live = habits.filter((h) => !h.archived && h.kind === 'count' && h.target > 0);
      const h = live.find((x) => x.shortcut) ?? live[0];
      if (!h) return setToast('Choisis une habitude pour le raccourci dans Habitudes');
      const date = todayKey();
      const before = entries[h.id]?.[date];
      addValue(h.id, date, h.step ?? 1);
      setToast(quickLabel(h, (before?.status === 'done' ? before.value : 0) + (h.step ?? 1)));
    };

    // 1. Ajouts faits depuis les notifications, puis état du jour pour le service worker
    sync().then(shortcut);
    const unsub = useStore.subscribe((s, prev) => {
      if (s.entries !== prev.entries || s.habits !== prev.habits) put('snapshot', snapshotOf(s.habits, s.entries)).catch(() => undefined);
    });
    const onVisible = () => document.visibilityState === 'visible' && sync();
    document.addEventListener('visibilitychange', onVisible);
    const onMessage = (e: MessageEvent) => e.data?.type === 'quick-queue' && sync();
    const onToast = (e: Event) => setToast(String((e as CustomEvent).detail));
    window.addEventListener('multi-toast', onToast);
    navigator.serviceWorker?.addEventListener('message', onMessage);

    return () => {
      unsub();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('multi-toast', onToast);
      navigator.serviceWorker?.removeEventListener('message', onMessage);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  return [toast, () => setToast(null)];
}
