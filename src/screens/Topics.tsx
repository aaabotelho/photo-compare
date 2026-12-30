import { isOne, t } from '../lib/i18n';
import { useRef, useState } from 'react';
import type { Store } from '../App';
import { dueText, everyText, nextDue, today } from '../lib/dates';
import { makeBackup, readBackup } from '../lib/backup';
import { download } from '../lib/photo';
import { BlobImage, Header, IconLink } from '../ui';

export function Topics({ store }: { store: Store }) {
  const restoreInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  const items = store.topics
    .map((topic) => {
      const photos = store.photosOf(topic.id);
      return { topic, photos, due: nextDue(topic, photos) };
    })
    .sort((a, b) => a.due.localeCompare(b.due));

  const backup = async () => {
    setMessage(t('backupPreparing'));
    try {
      download(await makeBackup(store.topics, store.photos), `photo-compare-${today()}.zip`);
      setMessage(t('backupReady'));
    } catch {
      setMessage(t('backupFailed'));
    }
  };

  const restore = async (file: File) => {
    try {
      const found = await readBackup(file);
      if (await store.save(found)) setMessage(t('restored', { topics: found.topics.length, photos: found.photos.length }));
    } catch {
      setMessage(t('notBackup'));
    }
  };

  return (
    <>
      <Header title="Photo Compare"><IconLink icon="settings" label={t('settings')} href="#settings" /></Header>
      {items.length === 0 && (
        <div className="empty">
          <h2>{t('emptyTitle')}</h2>
          <p>{t('emptyText')}</p>
        </div>
      )}
      <ul className="topics">
        {items.map(({ topic, photos, due }) => {
          const state = dueText(due);
          const last = photos.at(-1);
          return (
            <li key={topic.id}>
              <a href={`#t--${topic.id}`}>
                <span className="thumb">{last && <BlobImage blob={last.blob} alt="" />}</span>
                <span className="grow">
                  <strong>{topic.name}</strong>
                  <small>{t(isOne(photos.length) ? 'photoOne' : 'photoMany', { n: photos.length })} · {everyText(topic.every, topic.unit)}</small>
                </span>
                <span className={state.isDue ? 'due now' : 'due'}>{state.text}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <a className="button primary" href="#new">{t('addTopic')}</a>

      <section className="backup">
        <h2>{t('backup')}</h2>
        <p>{t('backupText')}</p>
        <div className="row">
          <button type="button" onClick={backup} disabled={store.topics.length === 0}>{t('saveBackup')}</button>
          <button type="button" onClick={() => restoreInput.current?.click()}>{t('restoreBackup')}</button>
        </div>
        <input
          ref={restoreInput} type="file" accept=".zip,application/zip" hidden aria-label={t('restoreBackup')}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void restore(file);
          }}
        />
        <p aria-live="polite">{message}</p>
      </section>
    </>
  );
}
