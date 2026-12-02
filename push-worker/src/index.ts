/**
 * Service d'envoi des rappels de l'app Multi.
 * - POST /sync   : enregistre l'abonnement push d'un appareil et ses rappels
 * - POST /test   : envoie une notification de test à cet appareil
 * - POST /unsync : supprime l'appareil
 * - cron (chaque minute) : envoie les rappels dont l'heure locale correspond
 *
 * Les rappels sont génériques (titre, texte, heure, jours) : les habitudes
 * s'en servent aujourd'hui, un futur module Tâches pourra faire de même.
 */
import { buildPushPayload, type PushSubscription, type VapidKeys } from '@block65/webcrypto-web-push';

interface Env {
  STORE: KVNamespace;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  ALLOWED_ORIGINS: string;
}

export interface Reminder {
  id: string;
  title: string;
  body?: string;
  /** Heure locale HH:MM */
  time: string;
  /** Jours de la semaine, 0 = lundi … 6 = dimanche. Vide = tous les jours */
  days: number[];
  /** Page à ouvrir au clic */
  url?: string;
}

interface Device {
  sub: PushSubscription;
  tz: string;
  reminders: Reminder[];
  updatedAt: string;
}

type Devices = Record<string, Device>;

const KEY = 'devices';
const MAX_DEVICES = 20;
const MAX_REMINDERS = 100;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const origin = req.headers.get('origin') ?? '';
    const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
    const cors: Record<string, string> = allowed.includes(origin)
      ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin' }
      : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return new Response('Multi push', { headers: cors });
    if (!allowed.includes(origin)) return new Response('Origine refusée', { status: 403 });

    const url = new URL(req.url);
    let body: { deviceId?: string; subscription?: PushSubscription; tz?: string; reminders?: Reminder[] };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'JSON invalide' }, 400, cors);
    }
    const id = body.deviceId;
    if (!id || !/^[a-z0-9]{16,40}$/.test(id)) return json({ error: 'deviceId invalide' }, 400, cors);

    const devices = ((await env.STORE.get<Devices>(KEY, 'json')) ?? {}) as Devices;

    if (url.pathname === '/sync') {
      const sub = body.subscription;
      if (!sub?.endpoint?.startsWith('https://') || !sub.keys?.auth || !sub.keys?.p256dh) {
        return json({ error: 'abonnement invalide' }, 400, cors);
      }
      if (!devices[id] && Object.keys(devices).length >= MAX_DEVICES) return json({ error: 'trop d’appareils' }, 429, cors);
      const reminders = (body.reminders ?? []).filter(validReminder).slice(0, MAX_REMINDERS);
      devices[id] = { sub, tz: validTz(body.tz) ? body.tz! : 'Europe/Paris', reminders, updatedAt: new Date().toISOString() };
      await env.STORE.put(KEY, JSON.stringify(devices));
      return json({ ok: true, reminders: reminders.length }, 200, cors);
    }

    if (url.pathname === '/unsync') {
      delete devices[id];
      await env.STORE.put(KEY, JSON.stringify(devices));
      return json({ ok: true }, 200, cors);
    }

    if (url.pathname === '/test') {
      const d = devices[id];
      if (!d) return json({ error: 'appareil inconnu' }, 404, cors);
      const status = await send(env, d.sub, { title: 'Notifications activées', body: 'Tes rappels arriveront ici' });
      return json({ ok: status < 300, status }, 200, cors);
    }

    return json({ error: 'introuvable' }, 404, cors);
  },

  async scheduled(_event: ScheduledEvent, env: Env): Promise<void> {
    const devices = (await env.STORE.get<Devices>(KEY, 'json')) ?? {};
    const now = new Date();
    let changed = false;
    for (const [id, d] of Object.entries(devices)) {
      const { hm, dow } = localNow(now, d.tz);
      for (const r of d.reminders) {
        if (r.time !== hm || (r.days.length > 0 && !r.days.includes(dow))) continue;
        const status = await send(env, d.sub, { title: r.title, body: r.body ?? '', url: r.url ?? './', tag: r.id });
        if (status === 404 || status === 410) {
          // Abonnement expiré ou révoqué
          delete devices[id];
          changed = true;
          break;
        }
      }
    }
    if (changed) await env.STORE.put(KEY, JSON.stringify(devices));
  },
};

async function send(env: Env, sub: PushSubscription, data: Record<string, string>): Promise<number> {
  const vapid: VapidKeys = { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  const payload = await buildPushPayload({ data, options: { ttl: 3600, urgency: 'high' } }, sub, vapid);
  const res = await fetch(sub.endpoint, payload);
  return res.status;
}

function localNow(now: Date, tz: string) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday'));
  return { hm: `${get('hour')}:${get('minute')}`, dow };
}

function validTz(tz: unknown): boolean {
  if (typeof tz !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function validReminder(r: Reminder): boolean {
  return (
    typeof r?.id === 'string' && r.id.length <= 64 &&
    typeof r.title === 'string' && r.title.length <= 120 &&
    (r.body === undefined || (typeof r.body === 'string' && r.body.length <= 240)) &&
    typeof r.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time) &&
    Array.isArray(r.days) && r.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  );
}

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'content-type': 'application/json' } });
}
