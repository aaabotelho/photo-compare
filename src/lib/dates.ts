import type { Photo, Topic, Unit } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export const toDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toDay(new Date());
const fromDay = (day: string) => new Date(`${day}T12:00:00`);

/** 31 January + 1 month = the last day of February */
export function addInterval(day: string, every: number, unit: Unit): string {
  const d = fromDay(day);
  if (unit === 'month') {
    const wanted = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + every);
    const lastOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(wanted, lastOfMonth));
  } else {
    d.setDate(d.getDate() + every * (unit === 'week' ? 7 : 1));
  }
  return toDay(d);
}

export const daysBetween = (a: string, b: string) => Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);

/** Oldest first */
export const sortPhotos = (photos: Photo[]) =>
  [...photos].sort((a, b) => a.takenOn.localeCompare(b.takenOn) || a.addedAt - b.addedAt);

/** The day the next photo should be taken. `photos` must be oldest first. */
export const nextDue = (topic: Topic, photos: Photo[]) => {
  const last = photos.at(-1);
  return last ? addInterval(last.takenOn, topic.every, topic.unit) : today();
};

export function dueText(due: string, now = today()): { text: string; isDue: boolean } {
  const days = daysBetween(now, due);
  if (days === 0) return { text: 'Due today', isDue: true };
  if (days < 0) return { text: days === -1 ? '1 day late' : `${-days} days late`, isDue: true };
  return { text: days === 1 ? 'Tomorrow' : `In ${days} days`, isDue: false };
}

export const showDay = (day: string) =>
  fromDay(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const everyText = (every: number, unit: Unit) => (every === 1 ? `Every ${unit}` : `Every ${every} ${unit}s`);

export function apartText(a: string, b: string): string {
  const days = Math.abs(daysBetween(a, b));
  return days === 1 ? '1 day apart' : `${days} days apart`;
}
