import { t } from './i18n';
import type { Topic } from './types';
import { addInterval, toDay } from './dates';

/** First reminder: the day the next photo is due, or the next time that hour comes if that has passed */
export function firstReminder(topic: Topic, due: string, now = new Date()): string {
  const today = toDay(now);
  if (due > today) return due;
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return topic.time > time ? today : addInterval(today, 1, 'day');
}

export function repeatRule(topic: Topic, start: string): string {
  const freq = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY' }[topic.unit];
  const dayOfMonth = Number(start.slice(8));
  // The 29th, 30th or 31st: in a shorter month, use its last day instead of skipping the month
  const shortMonths =
    topic.unit === 'month' && dayOfMonth > 28
      ? `;BYMONTHDAY=${[28, 29, 30, 31].filter((d) => d <= dayOfMonth).join(',')};BYSETPOS=-1`
      : '';
  return `FREQ=${freq};INTERVAL=${topic.every}${shortMonths}`;
}

const stamp = (day: string, time: string) => `${day.replaceAll('-', '')}T${time.replace(':', '')}00`;

function endOf(day: string, time: string) {
  const d = new Date(`${day}T${time}:00`);
  d.setMinutes(d.getMinutes() + 10);
  return stamp(toDay(d), `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
}

export const googleCalendarLink = (topic: Topic, start: string, appUrl: string) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE',
    text: t('eventTitle', { name: topic.name }),
    dates: `${stamp(start, topic.time)}/${endOf(start, topic.time)}`,
    recur: `RRULE:${repeatRule(topic, start)}`,
    details: appUrl,
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  })}`;
