/**
 * Notifications de l'application Android : c'est le téléphone qui les programme
 * (alarmes Android), sans passer par le service de rappels ni par internet.
 * Même contenu que la version web : rappels d'habitudes et de tâches, bilan du jour,
 * fin de repos Muscu, bouton « +25 cl » sur les habitudes quantitatives.
 */
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { useStore } from '../store';
import { useTasks } from '../tasks/store';
import { useWorkout } from '../workout/store';
import { remindersFor, taskReminders, REVIEW_ID } from '../push';
import { snapshotOf, quickLabel } from '../quick';
import { todayKey } from '../dates';
import { n } from '../format';
import { openView } from './platform';

export type NativeState = 'denied' | 'off' | 'on';

const OFF_KEY = 'multi-native-notif-off';
const CH_REMIND = 'rappels';
const CH_TIMER = 'repos';
/** Identifiants réservés aux minuteurs de repos */
const TIMER_IDS = [990001, 990002];
/** Samsung refuse plus de 500 alarmes par app : on garde de la marge */
const MAX_ALARMS = 400;

const isOff = () => localStorage.getItem(OFF_KEY) === '1';

export async function nativeState(): Promise<NativeState> {
  const p = await LocalNotifications.checkPermissions();
  if (p.display === 'denied') return 'denied';
  return p.display === 'granted' && !isOff() ? 'on' : 'off';
}

async function setupChannels() {
  await LocalNotifications.createChannel({ id: CH_REMIND, name: 'Rappels', description: 'Habitudes, tâches et bilan du jour', importance: 4, vibration: true });
  await LocalNotifications.createChannel({ id: CH_TIMER, name: 'Fin de repos', description: 'Muscu : fin des séries et du repos', importance: 5, vibration: true });
}

export async function nativeEnable(): Promise<void> {
  const p = await LocalNotifications.requestPermissions();
  if (p.display !== 'granted') throw new Error('Notifications refusées');
  localStorage.removeItem(OFF_KEY);
  await setupChannels();
  await rescheduleReminders(true);
}

export async function nativeDisable(): Promise<void> {
  localStorage.setItem(OFF_KEY, '1');
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((x) => ({ id: x.id })) });
}

export async function nativeTest(): Promise<void> {
  await LocalNotifications.schedule({
    notifications: [{ id: 990100, title: 'Notifications activées', body: 'Tes rappels arriveront ici', channelId: CH_REMIND, smallIcon: 'ic_stat_multi', schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true } }],
  });
}

/** Entier positif stable à partir d'un texte (les notifications Android ont un id numérique) */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return (h >>> 0) % 900000 + 1;
}

/** Jour : 0 = lundi … 6 = dimanche → Android : 1 = dimanche … 7 = samedi */
const weekday = (d: number) => ((d + 1) % 7) + 1;

function at(date: string, time: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, mi);
}

function addDays(date: string, k: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(y, m - 1, d + k);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** Liste complète des notifications programmées pour les rappels */
function buildReminders(): { list: LocalNotificationSchema[]; types: { id: string; title: string }[] } {
  const s = useStore.getState();
  const t = useTasks.getState();
  const now = Date.now();
  const today = todayKey();
  const list: LocalNotificationSchema[] = [];
  const types: { id: string; title: string }[] = [];
  const base = { channelId: CH_REMIND, smallIcon: 'ic_stat_multi' };

  // Habitudes et tâches
  const reminders = [...remindersFor(s.habits, s.review).filter((r) => r.id !== REVIEW_ID), ...taskReminders(t.tasks, t.lists)];
  for (const r of reminders) {
    const view = r.id.startsWith('task-') ? 'tasks' : 'today';
    const h = s.habits.find((x) => x.id === r.id);
    const quick = h && h.kind === 'count' && h.target > 0;
    if (quick) types.push({ id: `quick-${h.id}`, title: `+${n(h.step ?? 1)} ${h.unit || 'fois'}` });
    const common = { ...base, title: r.title, body: r.body ?? '', extra: { view, habitId: quick ? h.id : undefined }, actionTypeId: quick ? `quick-${h.id}` : undefined };
    const [hh, mm] = r.time.split(':').map(Number);
    if ('date' in r && r.date) {
      const when = at(r.date as string, r.time);
      if (when.getTime() > now) list.push({ ...common, id: hash(r.id), schedule: { at: when, allowWhileIdle: true } });
    } else if (r.days.length === 0) {
      list.push({ ...common, id: hash(r.id), schedule: { on: { hour: hh, minute: mm }, allowWhileIdle: true } });
    } else {
      for (const d of r.days) list.push({ ...common, id: hash(`${r.id}#${d}`), schedule: { on: { weekday: weekday(d), hour: hh, minute: mm }, allowWhileIdle: true } });
    }
  }

  // Bilan du jour : texte calculé maintenant pour aujourd'hui, générique pour les 6 jours suivants
  if (s.review.enabled && s.habits.some((h) => !h.archived)) {
    const snap = snapshotOf(s.habits, s.entries);
    for (let k = 0; k < 7; k++) {
      const date = addDays(today, k);
      const when = at(date, s.review.time);
      if (when.getTime() <= now) continue;
      const pending = k === 0 ? snap.review.pending : snap.review.all;
      const body = pending.length === 0
        ? 'Tout est rempli pour aujourd’hui, bravo'
        : `${pending.length} à remplir : ${pending.slice(0, 4).join(', ')}${pending.length > 4 ? '…' : ''}`;
      list.push({ ...base, id: hash(`${REVIEW_ID}#${k}`), title: 'Bilan du jour', body, extra: { view: 'today' }, schedule: { at: when, allowWhileIdle: true } });
    }
  }
  return { list: list.slice(0, MAX_ALARMS), types };
}

let lastKey = '';

/** Reprogramme tous les rappels (annule ceux qui n'existent plus) */
async function rescheduleReminders(force = false): Promise<void> {
  if ((await nativeState()) !== 'on') return;
  const { list, types } = buildReminders();
  const key = JSON.stringify([list, types]);
  if (!force && key === lastKey) return;
  lastKey = key;
  if (types.length) await LocalNotifications.registerActionTypes({ types: types.map((x) => ({ id: x.id, actions: [{ id: 'add', title: x.title }] })) });
  const pending = await LocalNotifications.getPending();
  const old = pending.notifications.filter((x) => !TIMER_IDS.includes(x.id)).map((x) => ({ id: x.id }));
  if (old.length) await LocalNotifications.cancel({ notifications: old });
  if (list.length) await LocalNotifications.schedule({ notifications: list });
}

/** Minuteurs de repos : programmés seulement quand l'app passe en arrière-plan (sinon elle sonne déjà) */
async function syncTimers(timers: { at: number; title: string; body?: string }[]): Promise<void> {
  await LocalNotifications.cancel({ notifications: TIMER_IDS.map((id) => ({ id })) }).catch(() => undefined);
  if (document.visibilityState === 'visible' || (await nativeState()) !== 'on') return;
  const list = timers.filter((x) => x.at > Date.now() + 1000).slice(0, TIMER_IDS.length).map((x, i) => ({
    id: TIMER_IDS[i],
    title: x.title,
    body: x.body ?? '',
    channelId: CH_TIMER,
    smallIcon: 'ic_stat_multi',
    extra: { view: 'muscu' },
    schedule: { at: new Date(x.at), allowWhileIdle: true },
  }));
  if (list.length) await LocalNotifications.schedule({ notifications: list });
}

/** Démarrage de l'app Android : canaux, clics sur les notifications, reprogrammation à chaque changement */
export function startNativeNotifications(timersFor: (s: ReturnType<typeof useWorkout.getState>) => { at: number; title: string; body?: string }[]): void {
  void setupChannels().catch(() => undefined);

  void LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    const extra = (e.notification.extra ?? {}) as { view?: string; habitId?: string };
    if (e.actionId === 'add' && extra.habitId) {
      const { habits, entries, addValue } = useStore.getState();
      const h = habits.find((x) => x.id === extra.habitId);
      if (!h) return;
      const date = todayKey();
      const before = entries[h.id]?.[date];
      addValue(h.id, date, h.step ?? 1);
      window.dispatchEvent(new CustomEvent('multi-toast', { detail: quickLabel(h, (before?.status === 'done' ? before.value : 0) + (h.step ?? 1)) }));
      openView('today');
      return;
    }
    if (extra.view) openView(extra.view);
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = (force = false) => {
    clearTimeout(timer);
    timer = setTimeout(() => void rescheduleReminders(force).catch(() => { lastKey = ''; }), 800);
  };
  schedule(true);
  useStore.subscribe(() => schedule());
  useTasks.subscribe(() => schedule());

  const timers = () => void syncTimers(timersFor(useWorkout.getState())).catch(() => undefined);
  useWorkout.subscribe((s, prev) => {
    if (s.rest !== prev.rest || s.work !== prev.work) timers();
  });
  document.addEventListener('visibilitychange', () => {
    timers();
    // Nouveau jour ou retour dans l'app : le texte du bilan est recalculé
    if (document.visibilityState === 'visible') schedule(true);
  });
}
