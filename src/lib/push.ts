import type { Habit, ReviewSetting } from './types';
import { useStore } from './store';
import { goalLabel } from './format';

/** Adresse du service d'envoi (Cloudflare Worker, dossier push-worker/) */
export const PUSH_URL = 'https://multi-push.kipenn.workers.dev';
/** Clé publique VAPID du service (la clé privée reste côté Cloudflare) */
const VAPID_PUBLIC_KEY = 'BNPKuOmzQsfTKjHj4GMYaYWHru1MvVUItxCvAlvNUdvI1__5lbDLHai1tZaukCDn7hVJHSDYv6rOARfWJXglF1I';
const DEVICE_KEY = 'multi-device-id';

export type PushState = 'unsupported' | 'denied' | 'off' | 'on';

export function pushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return (await currentSubscription()) ? 'on' : 'off';
}

export async function post(path: string, body: unknown) {
  const res = await fetch(PUSH_URL + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Service de rappels : erreur ${res.status}`);
  return res.json();
}

/** Identifiant du rappel de bilan quotidien (repris par public/push-sw.js) */
export const REVIEW_ID = 'daily-review';

/** Rappels envoyés au service : un par habitude qui en a un, plus le bilan du jour. */
export function remindersFor(habits: Habit[], review?: ReviewSetting) {
  const list = habits
    .filter((h) => !h.archived && h.reminder)
    .map((h) => ({ id: h.id, title: h.name, body: goalLabel(h), time: h.reminder!.time, days: h.reminder!.days, url: './' }));
  if (review?.enabled && habits.some((h) => !h.archived)) {
    list.push({ id: REVIEW_ID, title: 'Bilan du jour', body: 'Remplis tes habitudes du jour', time: review.time, days: [], url: './' });
  }
  return list;
}

const currentReminders = () => {
  const s = useStore.getState();
  return remindersFor(s.habits, s.review);
};

export async function enablePush(): Promise<void> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications refusées');
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  await syncReminders(sub);
}

export async function syncReminders(sub?: PushSubscription | null): Promise<void> {
  const s = sub ?? (await currentSubscription());
  if (!s) return;
  await post('/sync', {
    deviceId: deviceId(),
    subscription: s.toJSON(),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    reminders: currentReminders(),
  });
}

export async function testPush(): Promise<void> {
  // Ré-enregistre d'abord l'appareil : le service peut ne pas le connaître encore
  await syncReminders();
  await post('/test', { deviceId: deviceId() });
}

/**
 * Envoie les rappels au service au démarrage, puis à chaque changement
 * (si les notifications sont activées sur cet appareil).
 */
export function startReminderSync(): void {
  if (!pushSupported()) return;
  let last = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = (force = false) => {
    const key = JSON.stringify(currentReminders());
    if (!force && key === last) return;
    last = key;
    clearTimeout(timer);
    timer = setTimeout(() => syncReminders().catch(() => { last = ''; }), 1000);
  };
  schedule(true);
  useStore.subscribe(() => schedule());
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  await post('/unsync', { deviceId: deviceId() }).catch(() => undefined);
  await sub?.unsubscribe();
}
