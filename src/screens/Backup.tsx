import { useRef, useState } from 'react';
import type { Store } from '../App';
import { makeBackup, readBackup } from '../lib/backup';
import { agoText, today } from '../lib/dates';
import { t } from '../lib/i18n';
import { backupDone, lastBackup } from '../lib/lastBackup';
import { download } from '../lib/photo';

export function Backup({ store }: { store: Store }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const last = lastBackup();

  const backup = async () => {
    setMessage(t('backupPreparing'));
    try {
      download(await makeBackup(store.topics, store.photos), `photo-compare-${today()}.zip`);
      backupDone();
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
    <section>
      <h2>{t('backup')}</h2>
      <p>{t('backupText')}</p>
      {last && <p>{t('lastBackup', { when: agoText(last) })}</p>}
      <div className="row">
        <button type="button" onClick={backup} disabled={store.topics.length === 0}>{t('saveBackup')}</button>
        <button type="button" onClick={() => input.current?.click()}>{t('restoreBackup')}</button>
      </div>
      <input
        ref={input} type="file" accept=".zip,application/zip" hidden aria-label={t('restoreBackup')}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void restore(file);
        }}
      />
      <p aria-live="polite">{message}</p>
    </section>
  );
}
