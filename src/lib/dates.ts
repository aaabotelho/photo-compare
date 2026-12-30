import { language, locale, t } from './i18n';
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
  if (days === 0) return { text: t('dueToday'), isDue: true };
  if (days < 0) return { text: t('late', { days: daysText(-days) }), isDue: true };
  const text = new Intl.RelativeTimeFormat(language(), { numeric: 'auto' }).format(days, 'day');
  return { text: text.charAt(0).toLocaleUpperCase(language()) + text.slice(1), isDue: false };
}

export const showDay = (day: string) =>
  fromDay(day).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });

const EVERY = { day: ['everyDay', 'everyDays'], week: ['everyWeek', 'everyWeeks'], month: ['everyMonth', 'everyMonths'] } as const;
export const everyText = (every: number, unit: Unit) => t(EVERY[unit][every === 1 ? 0 : 1], { n: every });

const withUnit = (n: number, unit: Unit) => new Intl.NumberFormat(language(), { style: 'unit', unit, unitDisplay: 'long' }).formatToParts(n);
/** "3 days", in the language of the app */
const daysText = (n: number) => withUnit(n, 'day').map((p) => p.value).join('');
/** "3 weeks ago", in the language of the app */
export function agoText(when: number, now = Date.now()): string {
  const days = Math.max(0, daysBetween(toDay(new Date(when)), toDay(new Date(now))));
  const text = new Intl.RelativeTimeFormat(language(), { numeric: 'auto' });
  if (days < 14) return text.format(-days, 'day');
  return days < 60 ? text.format(-Math.round(days / 7), 'week') : text.format(-Math.round(days / 30.4), 'month');
}
/** Only the word: "day" for 1, "days" for 2 */
export const unitWord = (n: number, unit: Unit) => withUnit(n, unit).find((p) => p.type === 'unit')?.value ?? unit;

export const apartText = (a: string, b: string) => t('apart', { days: daysText(Math.abs(daysBetween(a, b))) });
