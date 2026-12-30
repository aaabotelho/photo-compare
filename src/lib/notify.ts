import { REMINDER_SERVER } from '../config';
import { addInterval, nextDue, sortPhotos } from './dates';
import { language, t } from './i18n';
import type { Photo, Topic } from './types';

/**
 * Notifications. The phone works out every date; the server only gets a list of times and the
 * address for sending to this phone. What each notification says stays here, in REMINDERS, where
 * the service worker (public/sw.js) reads it when a message arrives.
 */
const REMINDERS = 'reminders';
const LAST_SENT = 'photo-compare-last-sent';
const AHEAD = 30;
const WEEK = 7 * 86_400_000;

export interface Planned {
  at: number;
  topicId: string;
  title: string;
}

/** The next 30 times for each topic: the day a photo is due, then every interval after it until one is taken */
export function plan(topics: Topic[], photos: Photo[], now = Date.now()): Planned[] {
  const all: Planned[] = [];
  for (const topic of topics.filter((x) => x.remind && !x.finished)) {
    const first = nextDue(topic, sortPhotos(photos.filter((p) => p.topicId === topic.id)));
    for (let step = 0, found = 0; found < AHEAD && step < 20_000; step++) {
      // Always counted from the first day, so that the 31st does not become the 28th for good
      const at = new Date(`${addInterval(first, step * topic.every, topic.unit)}T${topic.time}:00`).getTime();
      if (at <= now) continue;
      all.push({ at, topicId: topic.id, title: topic.name });
      found++;
    }
  }
  return all.sort((a, b) => a.at - b.at);
}

export type Support = 'yes' | 'install' | 'no';

export function support(): Support {
  if (!REMINDER_SERVER) return 'no';
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) return 'yes';
  // An iPhone or iPad offers notifications only to an app on the Home Screen (an iPad says it is a Mac)
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return apple && !matchMedia('(display-mode: standalone)').matches ? 'install' : 'no';
}

export const allowed = () => support() === 'yes' && Notification.permission === 'granted';

/** Asks the person. Call it straight from a tap: phones ignore it otherwise. */
export const askPermission = async () => (await Notification.requestPermission()) === 'granted';

const send = (method: 'PUT' | 'DELETE', body: object) =>
  fetch(`${REMINDER_SERVER}/reminders`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => {
    if (!r.ok) throw new Error(`Reminder server: ${r.status}`);
  });

async function subscribe(registration: ServiceWorkerRegistration): Promise<PushSubscription> {
  const existing = await registration.pushManager.getSubscription();
  if (existing) return existing;
  const response = await fetch(`${REMINDER_SERVER}/key`);
  if (!response.ok) throw new Error(`Reminder server: ${response.status}`);
  const { publicKey } = (await response.json()) as { publicKey: string };
  const key = Uint8Array.from(atob(publicKey.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
  return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}

async function run(topics: Topic[], photos: Photo[]) {
  const registration = await navigator.serviceWorker.ready;
  const planned = plan(topics, photos);
  const texts = { body: t('notifyBody'), other: t('notifyOther'), lang: language() };
  await (await caches.open(REMINDERS)).put('./reminders.json', Response.json({ planned, texts }));

  if (planned.length === 0) {
    const old = await registration.pushManager.getSubscription();
    if (old) {
      await send('DELETE', { subscription: old });
      await old.unsubscribe();
    }
    localStorage.removeItem(LAST_SENT);
    return;
  }
  const subscription = await subscribe(registration);
  const times = [...new Set(planned.map((p) => p.at))];
  const what = JSON.stringify([subscription.endpoint, times]);
  const last = JSON.parse(localStorage.getItem(LAST_SENT) ?? 'null') as { what: string; when: number } | null;
  if (last?.what === what && Date.now() - last.when < WEEK) return;
  await send('PUT', { subscription, times });
  localStorage.setItem(LAST_SENT, JSON.stringify({ what, when: Date.now() }));
}

let queue: Promise<unknown> = Promise.resolve();

/** Brings the server up to date. False if it could not be reached: the app tries again when it opens or is back online. */
export function syncReminders(topics: Topic[], photos: Photo[]): Promise<boolean> {
  if (!allowed()) return Promise.resolve(false);
  const result = queue.then(() => run(topics, photos)).then(() => true, () => false);
  queue = result;
  return result;
}
