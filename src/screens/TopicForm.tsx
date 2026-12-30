import { unitWord } from '../lib/dates';
import { cleanFolder, folderNames } from '../lib/folders';
import { t } from '../lib/i18n';
import { useState } from 'react';
import { go, type Draft, type Store } from '../App';
import type { Topic, Unit } from '../lib/types';
import { ConfirmButton, Header } from '../ui';
import { ImportButton } from './ImportButton';

export function TopicForm({ store, topic, onDraft }: { store: Store; topic?: Topic; onDraft: (d: Draft) => void }) {
  const [name, setName] = useState(topic?.name ?? '');
  const [every, setEvery] = useState(String(topic?.every ?? 2));
  const [unit, setUnit] = useState<Unit>(topic?.unit ?? 'week');
  const [time, setTime] = useState(topic?.time ?? '10:00');
  const [folder, setFolder] = useState(topic?.folder ?? '');
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [id] = useState(() => topic?.id ?? crypto.randomUUID());

  const save = async (): Promise<string | null> => {
    const n = Number(every);
    if (!name.trim()) return setError(t('nameFirst')), null;
    if (!Number.isInteger(n) || n < 1 || n > 365) return setError(t('wholeNumber')), null;
    const ok = await store.save({
      topics: [{ id, name: name.trim(), folder: cleanFolder(newFolder ?? folder, store.topics), every: n, unit, time: time || '10:00', ghost: topic?.ghost ?? 'last', remind: topic?.remind, finished: topic?.finished, createdAt: topic?.createdAt ?? Date.now() }],
    });
    return ok ? id : null;
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save().then((saved) => saved && go(topic ? `t--${saved}` : `t--${saved}--camera`));
      }}
    >
      <Header back={topic ? `#t--${topic.id}` : '#home'} title={topic ? t('editTopic') : t('newTopic')} />
      <label>
        {t('whatComparing')}
        <input value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder={t('nameExample')} maxLength={60} />
      </label>
      <label>
        {t('folder')}
        <select
          value={newFolder === null ? `=${folder}` : 'new'}
          onChange={(e) => {
            if (e.target.value === 'new') return setNewFolder('');
            setNewFolder(null);
            setFolder(e.target.value.slice(1));
          }}
        >
          <option value="=">{t('noFolder')}</option>
          {folderNames(store.topics).map((f) => <option key={f} value={`=${f}`}>{f}</option>)}
          <option value="new">{t('newFolder')}</option>
        </select>
      </label>
      {newFolder !== null && (
        <label>
          {t('folderName')}
          <input value={newFolder} maxLength={40} placeholder={t('folderExample')} onChange={(e) => setNewFolder(e.target.value)} />
        </label>
      )}
      <fieldset>
        <legend>{t('howOften')}</legend>
        <div className="row">
          <input className="short" type="number" inputMode="numeric" min={1} max={365} value={every} aria-label={t('number')} onChange={(e) => { setEvery(e.target.value); setError(''); }} />
          <select value={unit} aria-label={t('unit')} onChange={(e) => setUnit(e.target.value as Unit)}>
            {(['day', 'week', 'month'] as const).map((u) => <option key={u} value={u}>{unitWord(Number(every) || 1, u)}</option>)}
          </select>
        </div>
      </fieldset>
      <label>
        {t('reminderTime')}
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {topic ? (
        <>
          <button className="primary">{t('save')}</button>
          <p className="hint">{t('oldReminder')}</p>
          <div className="part">
            <p className="hint">{t('finishText')}</p>
            <button type="button" onClick={() => void store.save({ topics: [{ ...topic, finished: !topic.finished }] }).then((ok) => ok && go(topic.finished ? `t--${topic.id}` : 'home'))}>
              {t(topic.finished ? 'reopen' : 'finishTopic')}
            </button>
          </div>
          <ConfirmButton
            danger
            confirm={t('delete')}
            label={t('deleteTopic')}
            question={t('deleteTopicAsk', { name: topic.name })}
            onConfirm={() => void store.save({ deleteTopics: [topic.id], deletePhotos: store.photosOf(topic.id).map((p) => p.id) }).then((ok) => ok && go('home'))}
          />
        </>
      ) : (
        <>
          <button className="primary">{t('takeFirst')}</button>
          <ImportButton
            label={t('importFirst')}
            onDraft={(d) => { go(`t--${d.topicId}`); onDraft(d); }}
            before={save}
          />
        </>
      )}
    </form>
  );
}
