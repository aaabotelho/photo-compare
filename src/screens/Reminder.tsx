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
    if (apple) setMessage('Save it to Files. Then open the Files app, tap "reminder" and choose Add All.');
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
      <h2>Reminder</h2>
      <p>Add a repeating event to your calendar: {everyText(topic.every, topic.unit).toLowerCase()} at {topic.time}, from {showDay(start)}. Your phone then reminds you, even with the app closed.</p>
      <div className="row">
        <a className="button" target="_blank" rel="noreferrer" href={googleCalendarLink(topic, start, appUrl)}>Google Calendar</a>
        <button type="button" onClick={() => void addFile()}>{apple ? 'Apple Calendar' : 'Calendar file'}</button>
      </div>
      <p aria-live="polite">{message}</p>
    </section>
  );
}
