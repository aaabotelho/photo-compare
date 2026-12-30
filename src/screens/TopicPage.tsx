import { t } from '../lib/i18n';
import type { Draft, Store } from '../App';
import { dueText, everyText, nextDue, showDay } from '../lib/dates';
import type { Photo, Topic } from '../lib/types';
import { BlobImage, Header, IconLink } from '../ui';
import { ImportButton } from './ImportButton';
import { Reminder } from './Reminder';

export function TopicPage({ store, topic, photos, onDraft }: { store: Store; topic: Topic; photos: Photo[]; onDraft: (d: Draft) => void }) {
  const due = nextDue(topic, photos);
  const state = dueText(due);

  return (
    <>
      <Header back="#home" title={topic.name}><IconLink icon="edit" label={t('editTopic')} href={`#t--${topic.id}--edit`} /></Header>
      <p className="next">
        {topic.finished ? t('finished') : <><span className={state.isDue ? 'due now' : 'due'}>{state.text}</span> {everyText(topic.every, topic.unit)}</>}
      </p>
      <div className="stack">
        {!topic.finished && <a className="button primary" href={`#t--${topic.id}--camera`}>{t('takePhoto')}</a>}
        {photos.length > 1 && (
          <div className="row">
            <a className="button" href={`#t--${topic.id}--compare`}>{t('compare')}</a>
            <a className="button" href={`#t--${topic.id}--play`}>{t('play')}</a>
          </div>
        )}
        {!topic.finished && <ImportButton label={t('importPhoto')} before={async () => topic.id} onDraft={onDraft} />}
      </div>

      {photos.length === 0 ? (
        <p className="empty">{t('noPhotos')}</p>
      ) : (
        <ul className="grid">
          {[...photos].reverse().map((p) => (
            <li key={p.id}>
              <a href={`#t--${topic.id}--p--${p.id}`}>
                <BlobImage blob={p.blob} alt={t('photoOf', { date: showDay(p.takenOn) })} />
                <span>{showDay(p.takenOn)}</span>
                {p.note && <small>{p.note}</small>}
              </a>
            </li>
          ))}
        </ul>
      )}

      {!topic.finished && <Reminder store={store} topic={topic} />}
    </>
  );
}
