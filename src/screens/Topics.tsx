import { useState } from 'react';
import type { Store } from '../App';
import { agoText, dueText, everyText, nextDue } from '../lib/dates';
import { closedFolders, folderNames, saveClosedFolders } from '../lib/folders';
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

interface Item {
  topic: Topic;
  photos: Photo[];
}

/** A folder that opens and closes. While closed it still shows if something in it is due. */
function Folder({ name, items, open, onToggle }: { name: string; items: Item[]; open: boolean; onToggle: () => void }) {
  const state = dueText(nextDue(items[0].topic, items[0].photos));
  return (
    <li className="folder">
      <div className="row">
        <button type="button" className="fold" aria-expanded={open} onClick={onToggle}>
          <span className="arrow" aria-hidden="true" />
          <span className="grow">{name} <small>{items.length}</small></span>
          {!open && state.isDue && <span className="due now">{state.text}</span>}
        </button>
        <IconLink icon="edit" label={`${t('editFolder')}: ${name}`} href={`#f--${items[0].topic.id}`} />
      </div>
      {open && <ul>{items.map((x) => <Row key={x.topic.id} {...x} />)}</ul>}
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
  const [closed, setClosed] = useState(closedFolders);
  const toggle = (name: string) => {
    const next = closed.includes(name) ? closed.filter((x) => x !== name) : [...closed, name];
    setClosed(next);
    saveClosedFolders(next);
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
      {needsBackup(store.photos, last) && (
        <a className="notice" href="#settings">
          <span>{last ? t('lastBackup', { when: agoText(last) }) : t('noBackup')}</span>
          <strong>{t('saveBackup')}</strong>
        </a>
      )}
      <ul className="topics">
        {active.filter((x) => !x.topic.folder).map((x) => <Row key={x.topic.id} {...x} />)}
        {folderNames(active.map((x) => x.topic)).map((name) => (
          <Folder key={name} name={name} items={active.filter((x) => x.topic.folder === name)} open={!closed.includes(name)} onToggle={() => toggle(name)} />
        ))}
      </ul>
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
