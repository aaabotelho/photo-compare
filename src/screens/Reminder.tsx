import { t } from '../lib/i18n';
import { useState } from 'react';
import { everyText, showDay } from '../lib/dates';
import { download } from '../lib/photo';
import { calendarFile, calendarRoute, firstReminder, googleCalendarLink, isApple } from '../lib/reminder';
import type { Topic } from '../lib/types';

export function Reminder({ topic, due }: { topic: Topic; due: string }) {
  const [message, setMessage] = useState('');
  const start = firstReminder(topic, due);
  const appUrl = location.href.split('#')[0];
  const apple = isApple(navigator.userAgent, navigator.maxTouchPoints);

  const addFile = async () => {
    const file = new File([calendarFile(topic, start, appUrl)], 'reminder.ics', { type: 'text/calendar' });
    const route = calendarRoute({
      userAgent: navigator.userAgent,
      touchPoints: navigator.maxTouchPoints,
      installed: matchMedia('(display-mode: standalone)').matches,
      inFrame: window.self !== window.top,
    });
    if (route === 'preview') {
      const url = URL.createObjectURL(file);
      location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      return;
    }
    if (apple) setMessage(t('filesHint'));
    if (route === 'share' && navigator.canShare?.({ files: [file] })) {
      try {
        return await navigator.share({ files: [file] });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // closed by the person
      }
    }
    download(file, file.name);
  };

  return (
    <section>
      <h2>{t('reminder')}</h2>
      <p>{t('reminderText', { every: everyText(topic.every, topic.unit), time: topic.time, date: showDay(start) })}</p>
      <div className="row">
        <a className="button" target="_blank" rel="noreferrer" href={googleCalendarLink(topic, start, appUrl)}>Google Calendar</a>
        <button type="button" onClick={() => void addFile()}>{apple ? 'Apple Calendar' : t('calendarFile')}</button>
      </div>
      <p aria-live="polite">{message}</p>
    </section>
  );
}
