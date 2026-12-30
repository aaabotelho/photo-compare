import { DurableObject } from 'cloudflare:workers';
import { fromBase64Url, makeKeys, sendPush, type Subscription, type VapidKeys } from './push';

/**
 * Sends the "time for a photo" notifications.
 *
 * It keeps, for each device, only the push address its browser gave and a list of times.
 * No topic names, no photos, no accounts: the app on the phone works out what to show.
 *
 *   GET    /key       the public key a browser needs to accept notifications from here
 *   PUT    /reminders { subscription, times }   replaces everything saved for that device
 *   DELETE /reminders { subscription }          forgets the device
 */
export interface Env {
  APP_URL: string;
  DEVICES: DurableObjectNamespace<Device>;
  KEYS: DurableObjectNamespace<Keys>;
}

const MAX_TIMES = 1000;
const TWO_YEARS = 2 * 366 * 86_400_000;

/** Only the push services of real browsers, so that nobody can use this server to call other addresses */
const PUSH_SERVICES = [
  /^web\.push\.apple\.com$/,
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^[\w-]+\.notify\.windows\.com$/,
];

/** The pair of keys that proves the messages come from this server. Made once, and never leaves it. */
export class Keys extends DurableObject<Env> {
  private keys?: VapidKeys;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      this.keys = await ctx.storage.get<VapidKeys>('keys');
      if (this.keys) return;
      this.keys = await makeKeys();
      await ctx.storage.put('keys', this.keys);
    });
  }

  get(): VapidKeys {
    return this.keys!;
  }
}

/** One device: its push address, its times, and an alarm set for the first of them */
export class Device extends DurableObject<Env> {
  async save(subscription: Subscription, times: number[]) {
    if (times.length === 0) return this.forget();
    await this.ctx.storage.put({ subscription, times });
    await this.ctx.storage.setAlarm(times[0]);
  }

  async forget() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  async alarm(info?: AlarmInvocationInfo) {
    const subscription = await this.ctx.storage.get<Subscription>('subscription');
    const times = (await this.ctx.storage.get<number[]>('times')) ?? [];
    if (!subscription) return;
    const now = Date.now();
    if (times[0] <= now) {
      const keys = await this.env.KEYS.get(this.env.KEYS.idFromName('keys')).get();
      const status = await sendPush(subscription, 'reminder', keys, this.env.APP_URL).catch(() => 0);
      // The person removed the app or turned notifications off
      if (status === 404 || status === 410) return this.forget();
      if ((status < 200 || status > 299) && (info?.retryCount ?? 0) < 5) {
        console.warn('Push not accepted', status);
        throw new Error(`Push not accepted: ${status}`); // Cloudflare tries again a little later
      }
    }
    // The list may have been replaced while the message was being sent
    const latest = ((await this.ctx.storage.get<number[]>('times')) ?? []).filter((t) => t > now);
    if (latest.length === 0) return this.forget();
    await this.ctx.storage.put('times', latest);
    await this.ctx.storage.setAlarm(latest[0]);
  }
}

function readSubscription(value: unknown): Subscription | null {
  const s = value as Subscription | null;
  try {
    const url = new URL(s!.endpoint);
    if (url.protocol !== 'https:' || url.port || s!.endpoint.length > 1000 || !PUSH_SERVICES.some((p) => p.test(url.hostname))) return null;
    if (fromBase64Url(s!.keys.p256dh).length !== 65 || fromBase64Url(s!.keys.auth).length !== 16) return null;
    return { endpoint: s!.endpoint, keys: { p256dh: s!.keys.p256dh, auth: s!.keys.auth } };
  } catch {
    return null;
  }
}

function readTimes(value: unknown, now = Date.now()): number[] | null {
  if (!Array.isArray(value) || value.length > MAX_TIMES || !value.every(Number.isSafeInteger)) return null;
  return [...new Set(value as number[])].filter((t) => t > now && t < now + TWO_YEARS).sort((a, b) => a - b);
}

export default {
  async fetch(request, env) {
    const origin = new URL(env.APP_URL).origin;
    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, PUT, DELETE',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const reply = (status: number, body: object = {}) => Response.json(body, { status, headers });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const { pathname } = new URL(request.url);
    if (pathname === '/key' && request.method === 'GET') {
      const { publicKey } = await env.KEYS.get(env.KEYS.idFromName('keys')).get();
      return reply(200, { publicKey });
    }
    if (pathname !== '/reminders' || !['PUT', 'DELETE'].includes(request.method)) return reply(404);
    if (request.headers.get('Origin') !== origin) return reply(403);

    const raw = await request.text();
    if (raw.length > 40_000) return reply(413);
    let body: { subscription?: unknown; times?: unknown };
    try {
      body = JSON.parse(raw) ?? {};
    } catch {
      return reply(400);
    }
    const subscription = readSubscription(body.subscription);
    if (!subscription) return reply(400);
    const device = env.DEVICES.get(env.DEVICES.idFromName(subscription.endpoint));
    if (request.method === 'DELETE') {
      await device.forget();
      return reply(200);
    }
    const times = readTimes(body.times);
    if (!times) return reply(400);
    await device.save(subscription, times);
    return reply(200);
  },
} satisfies ExportedHandler<Env>;
