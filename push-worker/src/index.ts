/**
 * Service d'envoi des rappels de l'app Multi.
 * - POST /sync   : enregistre l'abonnement push d'un appareil et ses rappels
 * - POST /test   : envoie une notification de test à cet appareil
 * - POST /unsync : supprime l'appareil
 * - POST /timers : remplace les minuteurs ponctuels de l'appareil (fin de repos Muscu…)
 *
 * Chaque appareil a son propre Durable Object (classe Timers, nom historique) :
 * il garde l'abonnement, les rappels et les minuteurs, et se réveille avec une
 * alarme à l'heure exacte du prochain envoi. Pas de liste partagée entre
 * appareils, donc pas d'écritures qui s'écrasent.
 */
import { DurableObject } from 'cloudflare:workers';
import { buildPushPayload, type PushSubscription, type VapidKeys } from '@block65/webcrypto-web-push';

interface Env {
  TIMERS: DurableObjectNamespace<Timers>;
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
  /** Rappel unique : date locale AAAA-MM-JJ (les jours sont alors ignorés) */
  date?: string;
  /** Page à ouvrir au clic */
  url?: string;
}

interface Device {
  sub: PushSubscription;
  tz: string;
  reminders: Reminder[];
  updatedAt: string;
}

/** Notification ponctuelle à une date précise (horodatage en ms) */
export interface Timer {
  at: number;
  title: string;
  body?: string;
  tag: string;
}

/** Prochain créneau de rappels : instant et rappels concernés */
interface Slot {
  at: number;
  ids: string[];
}

const MAX_TIMERS = 10;
/** Un minuteur ne peut pas viser plus loin que 6 h */
const MAX_AHEAD = 6 * 3600 * 1000;
const MAX_REMINDERS = 100;
/** Un rappel en retard de plus de 30 min n'est plus envoyé */
const MAX_LATE = 30 * 60 * 1000;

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
    let body: { deviceId?: string; subscription?: PushSubscription; tz?: string; reminders?: Reminder[]; timers?: Timer[] };
    try {
      body = await req.json();
    } catch {
      return json({ error: 'JSON invalide' }, 400, cors);
    }
    const id = body.deviceId;
    if (!id || !/^[a-z0-9]{16,40}$/.test(id)) return json({ error: 'deviceId invalide' }, 400, cors);
    const device = env.TIMERS.get(env.TIMERS.idFromName(id));

    if (url.pathname === '/sync') {
      const sub = body.subscription;
      if (!sub?.endpoint?.startsWith('https://') || !sub.keys?.auth || !sub.keys?.p256dh) {
        return json({ error: 'abonnement invalide' }, 400, cors);
      }
      const reminders = (body.reminders ?? []).filter(validReminder).slice(0, MAX_REMINDERS);
      const tz = validTz(body.tz) ? body.tz! : 'Europe/Paris';
      const next = await device.sync({ sub, tz, reminders, updatedAt: new Date().toISOString() });
      return json({ ok: true, reminders: reminders.length, next }, 200, cors);
    }

    if (url.pathname === '/unsync') {
      await device.clear();
      return json({ ok: true }, 200, cors);
    }

    if (url.pathname === '/timers') {
      const now = Date.now();
      const timers = (body.timers ?? []).filter((t) => validTimer(t, now)).slice(0, MAX_TIMERS);
      const ok = await device.setTimers(timers);
      if (!ok) return json({ error: 'appareil inconnu' }, 404, cors);
      return json({ ok: true, timers: timers.length }, 200, cors);
    }

    if (url.pathname === '/test') {
      const status = await device.test();
      if (status === 0) return json({ error: 'appareil inconnu' }, 404, cors);
      return json({ ok: status < 300, status }, 200, cors);
    }

    return json({ error: 'introuvable' }, 404, cors);
  },
};

/** Un appareil : abonnement, rappels, minuteurs, et une alarme sur le prochain envoi */
export class Timers extends DurableObject<Env> {
  /** Enregistre l'appareil et ses rappels ; renvoie l'heure du prochain rappel (ISO) */
  async sync(device: Device): Promise<string | null> {
    await this.ctx.storage.put('device', device);
    // Les minuteurs suivent le nouvel abonnement
    await this.ctx.storage.put('sub', device.sub);
    const slot = nextSlot(device, Date.now());
    await this.ctx.storage.put('slot', slot);
    await this.reschedule();
    return slot ? new Date(slot.at).toISOString() : null;
  }

  async clear(): Promise<void> {
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.deleteAlarm();
  }

  async setTimers(timers: Timer[]): Promise<boolean> {
    const sub = await this.ctx.storage.get<PushSubscription>('sub');
    if (!sub) return false;
    await this.ctx.storage.put('timers', [...timers].sort((a, b) => a.at - b.at));
    await this.reschedule();
    return true;
  }

  /** Notification de test ; 0 si l'appareil n'est pas enregistré */
  async test(): Promise<number> {
    const device = await this.ctx.storage.get<Device>('device');
    if (!device) return 0;
    return send(this.env, device.sub, { title: 'Notifications activées', body: 'Tes rappels arriveront ici' });
  }

  async alarm(): Promise<void> {
    const now = Date.now();
    const sub = await this.ctx.storage.get<PushSubscription>('sub');
    const device = await this.ctx.storage.get<Device>('device');

    // Minuteurs (fin de repos…)
    const timers = (await this.ctx.storage.get<Timer[]>('timers')) ?? [];
    const due = timers.filter((t) => t.at <= now + 500);
    if (due.length) {
      await this.ctx.storage.put('timers', timers.filter((t) => t.at > now + 500));
      // Une notification de repos arrivée trop tard n'a plus de sens : 60 s de validité
      if (sub) for (const t of due) await send(this.env, sub, { title: t.title, body: t.body ?? '', tag: t.tag, url: './', kind: 'timer' }, 60).catch(() => 0);
    }

    // Rappels
    const slot = await this.ctx.storage.get<Slot | null>('slot');
    if (device && slot && slot.at <= now + 500) {
      if (now - slot.at < MAX_LATE) {
        for (const r of device.reminders.filter((x) => slot.ids.includes(x.id))) {
          const status = await send(this.env, device.sub, { title: r.title, body: r.body ?? '', url: r.url ?? './', tag: r.id }).catch(() => 0);
          if (status === 404 || status === 410) {
            // Abonnement expiré ou révoqué : l'app se réenregistrera à sa prochaine ouverture
            await this.clear();
            return;
          }
        }
      }
      await this.ctx.storage.put('slot', nextSlot(device, Math.max(now, slot.at)));
    }
    await this.reschedule();
  }

  /** Alarme sur le prochain minuteur ou rappel */
  private async reschedule(): Promise<void> {
    const timers = (await this.ctx.storage.get<Timer[]>('timers')) ?? [];
    const slot = await this.ctx.storage.get<Slot | null>('slot');
    const next = Math.min(timers[0]?.at ?? Infinity, slot?.at ?? Infinity);
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
    else await this.ctx.storage.deleteAlarm();
  }
}

/** Prochain créneau (strictement après `after`) où au moins un rappel tombe */
export function nextSlot(device: Device, after: number): Slot | null {
  const { tz, reminders } = device;
  const today = localParts(after, tz);
  let best: Slot | null = null;
  const consider = (at: number, id: string) => {
    if (at <= after) return;
    if (!best || at < best.at) best = { at, ids: [id] };
    else if (at === best.at) best.ids.push(id);
  };
  for (const r of reminders) {
    const [h, mi] = r.time.split(':').map(Number);
    if (r.date) {
      const [y, m, d] = r.date.split('-').map(Number);
      consider(zonedToUtc(y, m, d, h, mi, tz), r.id);
      continue;
    }
    // 8 jours suffisent pour trouver la prochaine occurrence d'un rappel hebdomadaire
    for (let k = 0; k < 8; k++) {
      const day = new Date(Date.UTC(today.y, today.m - 1, today.d + k));
      const dow = (day.getUTCDay() + 6) % 7;
      if (r.days.length > 0 && !r.days.includes(dow)) continue;
      const at = zonedToUtc(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate(), h, mi, tz);
      if (at > after) {
        consider(at, r.id);
        break;
      }
    }
  }
  return best;
}

function localParts(t: number, tz: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(t);
  const get = (k: string) => Number(parts.find((p) => p.type === k)?.value ?? 0);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour'), mi: get('minute'), s: get('second') };
}

/** Décalage du fuseau à l'instant t, en ms */
function tzOffset(t: number, tz: string): number {
  const p = localParts(t, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(t / 1000) * 1000;
}

/** Instant UTC d'une heure locale dans un fuseau */
function zonedToUtc(y: number, m: number, d: number, h: number, mi: number, tz: string): number {
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const off = tzOffset(guess - tzOffset(guess, tz), tz);
  return guess - off;
}

async function send(env: Env, sub: PushSubscription, data: Record<string, string>, ttl = 3600): Promise<number> {
  const vapid: VapidKeys = { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  const payload = await buildPushPayload({ data, options: { ttl, urgency: 'high' } }, sub, vapid);
  const res = await fetch(sub.endpoint, payload);
  return res.status;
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
    Array.isArray(r.days) && r.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
    (r.date === undefined || (typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date)))
  );
}

function validTimer(t: Timer, now: number): boolean {
  return (
    Number.isFinite(t?.at) && t.at > now - 5000 && t.at < now + MAX_AHEAD &&
    typeof t.title === 'string' && t.title.length <= 120 &&
    (t.body === undefined || (typeof t.body === 'string' && t.body.length <= 240)) &&
    typeof t.tag === 'string' && t.tag.length <= 64
  );
}

function json(data: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'content-type': 'application/json' } });
}
