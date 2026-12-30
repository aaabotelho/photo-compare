import { useRef, useState } from 'react';
import type { Store } from '../App';
import { dueText, everyText, nextDue, today } from '../lib/dates';
import { makeBackup, readBackup } from '../lib/backup';
import { download } from '../lib/photo';
import { BlobImage, Header } from '../ui';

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
    setMessage('Preparing the backup…');
    try {
      download(await makeBackup(store.topics, store.photos), `photo-compare-${today()}.zip`);
      setMessage('Backup ready. Keep the file somewhere outside this phone.');
    } catch {
      setMessage('The backup could not be made.');
    }
  };

  const restore = async (file: File) => {
    try {
      const found = await readBackup(file);
      if (await store.save(found)) setMessage(`Restored: ${found.topics.length} topics and ${found.photos.length} photos.`);
    } catch {
      setMessage('This file is not a Photo Compare backup.');
    }
  };

  return (
    <>
      <Header title="Photo Compare" />
      {items.length === 0 && (
        <div className="empty">
          <h2>What do you want to see change?</h2>
          <p>A plant, your teeth, a stain on the ceiling. Take a photo now, then the same one every few days or weeks, and compare any two dates.</p>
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
                  <small>{photos.length === 1 ? '1 photo' : `${photos.length} photos`} · {everyText(topic.every, topic.unit).toLowerCase()}</small>
                </span>
                <span className={state.isDue ? 'due now' : 'due'}>{state.text}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <a className="button primary" href="#new">Add topic</a>

      <section className="backup">
        <h2>Backup</h2>
        <p>Your photos are only on this device. If you delete the app or clear the browser, they are gone, so save a backup now and then.</p>
        <div className="row">
          <button type="button" onClick={backup} disabled={store.topics.length === 0}>Save backup</button>
          <button type="button" onClick={() => restoreInput.current?.click()}>Restore backup</button>
        </div>
        <input
          ref={restoreInput} type="file" accept=".zip,application/zip" hidden aria-label="Backup file"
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
