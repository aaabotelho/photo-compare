import { useState } from 'react';
import type { Store } from '../App';
import { everyText, showDay } from '../lib/dates';
import { t } from '../lib/i18n';
import { allowed, askPermission, plan, support, syncReminders } from '../lib/notify';
import { firstReminder, googleCalendarLink } from '../lib/reminder';
import type { Topic } from '../lib/types';

export function Reminder({ store, topic, due }: { store: Store; topic: Topic; due: string }) {
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const start = firstReminder(topic, due);
  const canNotify = support();
  const on = Boolean(topic.remind) && allowed();

  const turnOn = async () => {
    setMessage('');
    if (!(await askPermission())) return setMessage(t('notAllowed'));
    setWorking(true);
    const wanted = { ...topic, remind: true };
    const topics = store.topics.map((x) => (x.id === topic.id ? wanted : x));
    // Shown as on only once the server really has it
    if (await syncReminders(topics, store.photos)) await store.save({ topics: [wanted] });
    else setMessage(t('notifyFailed'));
    setWorking(false);
  };
  const turnOff = () => {
    setMessage('');
    void store.save({ topics: [{ ...topic, remind: false }] });
  };

  const next = on ? plan([topic], store.photos)[0] : undefined;
  return (
    <section>
      <h2>{t('reminder')}</h2>
      <p>{t('reminderText', { every: everyText(topic.every, topic.unit), time: topic.time, date: showDay(start) })}</p>
      {canNotify === 'yes' && (on ? (
        <>
          <p className="on">{t('notifyIsOn')}</p>
          <button type="button" onClick={turnOff}>{t('turnOff')}</button>
        </>
      ) : (
        <button type="button" className="primary" disabled={working} onClick={() => void turnOn()}>{t('notifyMe')}</button>
      ))}
      {canNotify === 'install' && <p>{t('installFirst')}</p>}
      <p className="error" aria-live="polite">{message}</p>
      {!next && <a className="button" target="_blank" rel="noreferrer" href={googleCalendarLink(topic, start, location.href.split('#')[0])}>{t('addGoogle')}</a>}
    </section>
  );
}
