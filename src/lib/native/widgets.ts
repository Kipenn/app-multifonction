/**
 * Widgets Android (voir android/.../widget/) :
 * - l'app envoie l'état du jour (instantané) à chaque changement ;
 * - les appuis faits sur les widgets s'accumulent dans une file côté Android,
 *   appliquée ici au retour dans l'app (ou tout de suite si elle est ouverte) ;
 * - le widget « Nouvelle tâche » ouvre l'app avec l'action new-task.
 */
import { registerPlugin } from '@capacitor/core';
import { useStore } from '../store';
import { useTasks } from '../tasks/store';
import { isDoneOn } from '../tasks/logic';
import { getEntry, isAvoid } from '../stats';
import { goalLabel } from '../format';
import { todayKey } from '../dates';
import { openView } from './platform';

interface WidgetBridge {
  setSnapshot(o: { json: string }): Promise<void>;
  takeQueue(): Promise<{ items: QueueItem[] }>;
  consumeAction(): Promise<{ action?: string | null }>;
  addListener(event: 'queue' | 'action', fn: () => void): Promise<unknown>;
}

interface QueueItem { key: string; date: string; op: 'add' | 'set'; amount?: number; done?: boolean }

const Bridge = registerPlugin<WidgetBridge>('WidgetBridge');

/** add : chaque appui ajoute un pas ; toggle : fait / pas fait ; avoid : « évité aujourd'hui » ; task : tâche cochée */
type Mode = 'add' | 'toggle' | 'avoid' | 'task';

interface Item {
  key: string;
  name: string;
  sub: string;
  color: string;
  mode: Mode;
  step: number;
  value: number;
  target: number;
  unit: string;
  done: boolean;
}

function snapshot(): string {
  const { habits, entries } = useStore.getState();
  const { tasks, lists } = useTasks.getState();
  const date = todayKey();
  const items: Item[] = [];

  for (const h of habits) {
    if (h.archived || h.createdAt > date) continue;
    const e = getEntry(entries, h.id, date);
    const value = e?.status === 'done' ? e.value : 0;
    const simple = h.kind === 'check' && (h.period !== 'day' || h.target <= 1);
    const mode: Mode = h.kind === 'check' && isAvoid(h) ? 'avoid' : simple ? 'toggle' : 'add';
    const target = mode === 'add' && h.period === 'day' ? h.target : 0;
    items.push({
      key: `h:${h.id}`,
      name: h.name,
      sub: `Habitude · ${goalLabel(h)}`,
      color: h.color,
      mode,
      step: h.kind === 'count' ? h.step ?? 1 : 1,
      value,
      target,
      unit: h.kind === 'count' ? h.unit || 'fois' : 'fois',
      done: mode === 'avoid' ? e?.status === 'missed' : mode === 'toggle' ? value > 0 : target > 0 && value >= target,
    });
  }

  // Tâches répétées et tâches pas encore faites (ou faites aujourd'hui)
  for (const t of tasks) {
    const done = isDoneOn(t, date);
    if (!t.repeat && t.done && !(date in t.doneDates)) continue;
    const list = lists.find((l) => l.id === t.listId);
    items.push({
      key: `t:${t.id}`,
      name: t.title,
      sub: t.repeat ? 'Tâche répétée' : list ? `Tâche · ${list.name}` : 'Tâche',
      color: list?.color ?? '#d6a04a',
      mode: 'task',
      step: 1,
      value: done ? 1 : 0,
      target: 0,
      unit: '',
      done,
    });
  }
  return JSON.stringify({ date, items });
}

async function drain() {
  const { items } = await Bridge.takeQueue();
  for (const q of items) {
    const [kind, id] = [q.key.slice(0, 1), q.key.slice(2)];
    if (kind === 'h') {
      const s = useStore.getState();
      const h = s.habits.find((x) => x.id === id);
      if (!h) continue;
      if (q.op === 'add') s.addValue(id, q.date, q.amount ?? 1);
      else if (isAvoid(h) && h.kind === 'check') s.setEntry(id, q.date, q.done ? { status: 'missed', value: 0 } : null);
      else s.setEntry(id, q.date, q.done ? { status: 'done', value: 1 } : null);
    } else {
      const ts = useTasks.getState();
      const t = ts.tasks.find((x) => x.id === id);
      if (t && isDoneOn(t, q.date) !== Boolean(q.done)) ts.toggleTask(id, q.date);
    }
  }
}

async function consumeAction() {
  const { action } = await Bridge.consumeAction();
  if (action) openView(action);
}

export function startWidgets(): void {
  let last = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const push = (force = false) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const json = snapshot();
      if (!force && json === last) return;
      last = json;
      Bridge.setSnapshot({ json }).catch(() => { last = ''; });
    }, 400);
  };
  const sync = () => drain().catch(() => undefined).finally(() => push(true));

  sync();
  void consumeAction().catch(() => undefined);
  useStore.subscribe(() => push());
  useTasks.subscribe(() => push());
  void Bridge.addListener('queue', () => void sync());
  void Bridge.addListener('action', () => void consumeAction().catch(() => undefined));
  document.addEventListener('visibilitychange', () => {
    // Retour dans l'app (nouveau jour, appuis faits sur les widgets)
    if (document.visibilityState === 'visible') sync();
  });
}
