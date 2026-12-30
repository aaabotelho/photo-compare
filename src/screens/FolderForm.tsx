import { useState } from 'react';
import { go, type Store } from '../App';
import { cleanFolder } from '../lib/folders';
import { t } from '../lib/i18n';
import { ConfirmButton, Header } from '../ui';

/** Rename a folder, or remove it and keep its topics */
export function FolderForm({ store, folder }: { store: Store; folder: string }) {
  const [name, setName] = useState(folder);
  const [error, setError] = useState('');
  const inside = store.topics.filter((x) => x.folder === folder);
  const others = store.topics.filter((x) => x.folder !== folder);

  const move = async (to: string | undefined) => {
    if (await store.save({ topics: inside.map((x) => ({ ...x, folder: to })) })) go('home');
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const to = cleanFolder(name, others);
        if (to) void move(to);
        else setError(t('nameFirst'));
      }}
    >
      <Header back="#home" title={t('editFolder')} />
      <label>
        {t('folderName')}
        <input value={name} maxLength={40} onChange={(e) => { setName(e.target.value); setError(''); }} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary">{t('save')}</button>
      <div className="part">
        <p className="hint">{t('removeFolderText')}</p>
        <ConfirmButton label={t('removeFolder')} question={t('removeFolderAsk', { name: folder })} confirm={t('removeFolder')} onConfirm={() => void move(undefined)} />
      </div>
    </form>
  );
}
