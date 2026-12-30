import type { Store } from '../App';
import { agoText, dueText, everyText, nextDue } from '../lib/dates';
import { isOne, t } from '../lib/i18n';
import { lastBackup, needsBackup } from '../lib/lastBackup';
import type { Photo, Topic } from '../lib/types';
import { BlobImage, Header, IconLink } from '../ui';

function Row({ topic, photos }: { topic: Topic; photos: Photo[] }) {
  const state = dueText(nextDue(topic, photos));
  const last = photos.at(-1);
  return (
    <li>
      <a href={`#t--${topic.id}`}>
        <span className="thumb">{last && <BlobImage blob={last.blob} alt="" />}</span>
        <span className="grow">
          <strong>{topic.name}</strong>
          <small>
            {t(isOne(photos.length) ? 'photoOne' : 'photoMany', { n: photos.length })}
            {!topic.finished && ` · ${everyText(topic.every, topic.unit)}`}
          </small>
        </span>
        {!topic.finished && <span className={state.isDue ? 'due now' : 'due'}>{state.text}</span>}
      </a>
    </li>
  );
}

export function Topics({ store }: { store: Store }) {
  const items = store.topics.map((topic) => ({ topic, photos: store.photosOf(topic.id) }));
  const active = items
    .filter((x) => !x.topic.finished)
    .sort((a, b) => nextDue(a.topic, a.photos).localeCompare(nextDue(b.topic, b.photos)));
  const finished = items.filter((x) => x.topic.finished);
  const last = lastBackup();

  return (
    <>
      <Header title="Photo Compare"><IconLink icon="settings" label={t('settings')} href="#settings" /></Header>
      {items.length === 0 && (
        <div className="empty">
          <h2>{t('emptyTitle')}</h2>
          <p>{t('emptyText')}</p>
        </div>
      )}
      {needsBackup(store.photos, last) && (
        <a className="notice" href="#settings">
          <span>{last ? t('lastBackup', { when: agoText(last) }) : t('noBackup')}</span>
          <strong>{t('saveBackup')}</strong>
        </a>
      )}
      <ul className="topics">{active.map((x) => <Row key={x.topic.id} {...x} />)}</ul>
      <a className="button primary" href="#new">{t('addTopic')}</a>
      {finished.length > 0 && (
        <section>
          <h2>{t('finished')}</h2>
          <ul className="topics">{finished.map((x) => <Row key={x.topic.id} {...x} />)}</ul>
        </section>
      )}
    </>
  );
}
