import { language, t } from './lib/i18n';
import { syncReminders } from './lib/notify';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadAll, write } from './lib/db';
import { sortPhotos } from './lib/dates';
import type { Photo, Topic } from './lib/types';
import { Topics } from './screens/Topics';
import { FolderForm } from './screens/FolderForm';
import { Settings } from './screens/Settings';
import { TopicForm } from './screens/TopicForm';
import { TopicPage } from './screens/TopicPage';
import { Align } from './screens/Align';
import { Camera } from './screens/Camera';
import { Compare } from './screens/Compare';
import { Play } from './screens/Play';
import { PhotoForm } from './screens/PhotoForm';

export interface Draft {
  topicId: string;
  blob: Blob;
  takenOn: string;
  /** Imported: first line it up with an earlier photo of the topic, if there is one */
  align?: boolean;
}

export interface Store {
  topics: Topic[];
  photosOf: (topicId: string) => Photo[];
  photos: Photo[];
  save: (change: Parameters<typeof write>[0]) => Promise<boolean>;
}

/** Addresses: #home  #settings  #new  #f--ID (the folder of that topic)  #t--ID  #t--ID--edit  #t--ID--camera  #t--ID--compare  #t--ID--play  #t--ID--p--PHOTO */
const useRoute = () => {
  const read = () => location.hash.slice(1).split('--');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const change = () => {
      setRoute(read());
      scrollTo(0, 0);
    };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);
  return route;
};

export const go = (path: string) => {
  location.hash = path;
};

export function App() {
  const [data, setData] = useState<{ topics: Topic[]; photos: Photo[] } | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [lang, setLang] = useState(language);
  const [page, id, sub, photoId] = useRoute();

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    loadAll().then(setData, () => {
      setData({ topics: [], photos: [] });
      setError(t('cannotSave'));
    });
  }, []);

  // A new screen starts at the top, also when the address stays the same
  useEffect(() => {
    scrollTo(0, 0);
  }, [draft]);

  // After every change, and when the phone is back online, the reminders are worked out again
  useEffect(() => {
    if (!data) return;
    const sync = () => void syncReminders(data.topics, data.photos);
    sync();
    addEventListener('online', sync);
    return () => removeEventListener('online', sync);
  }, [data, lang]);

  // A notification was tapped while the app was open
  useEffect(() => {
    const open = (e: MessageEvent) => {
      if (typeof e.data?.open === 'string') location.hash = e.data.open;
    };
    navigator.serviceWorker?.addEventListener('message', open);
    return () => navigator.serviceWorker?.removeEventListener('message', open);
  }, []);

  const save = useCallback<Store['save']>(async (change) => {
    try {
      await write(change);
      setData(await loadAll());
      setError('');
      // Asks the browser not to clear the photos when the phone runs low on space
      void navigator.storage?.persist?.();
      return true;
    } catch {
      setError(t('notSaved'));
      return false;
    }
  }, []);

  const store = useMemo<Store | null>(
    () => data && {
      topics: [...data.topics].sort((a, b) => a.createdAt - b.createdAt),
      photos: data.photos,
      photosOf: (topicId) => sortPhotos(data.photos.filter((p) => p.topicId === topicId)),
      save,
    },
    [data, save],
  );
  if (!store) return null;

  const topic = page === 't' ? store.topics.find((t) => t.id === id) : undefined;
  const photos = topic ? store.photosOf(topic.id) : [];
  const photo = sub === 'p' ? photos.find((p) => p.id === photoId) : undefined;

  const screen = () => {
    if (draft?.align) {
      const draftTopic = store.topics.find((t) => t.id === draft.topicId);
      const earlier = store.photosOf(draft.topicId);
      if (draftTopic && earlier.length > 0) {
        return (
          <Align
            store={store} topic={draftTopic} photos={earlier} blob={draft.blob}
            onDone={(blob) => setDraft({ ...draft, blob, align: false })} onCancel={() => setDraft(null)}
          />
        );
      }
    }
    if (draft) return <PhotoForm key="new" store={store} draft={draft} onClose={() => setDraft(null)} />;
    if (page === 'new') return <TopicForm store={store} onDraft={setDraft} />;
    if (page === 'settings') return <Settings store={store} onChange={() => setLang(language())} />;
    const folder = page === 'f' ? store.topics.find((x) => x.id === id)?.folder : undefined;
    if (folder) return <FolderForm key={folder} store={store} folder={folder} />;
    if (!topic) return <Topics store={store} />;
    if (sub === 'edit') return <TopicForm store={store} topic={topic} onDraft={setDraft} />;
    if (sub === 'camera') return <Camera store={store} topic={topic} photos={photos} onDraft={setDraft} />;
    if (sub === 'compare') return <Compare topic={topic} photos={photos} />;
    if (sub === 'play') return <Play topic={topic} photos={photos} />;
    if (photo) return <PhotoForm key={photo.id} store={store} photo={photo} onClose={() => go(`t--${topic.id}`)} />;
    return <TopicPage store={store} topic={topic} photos={photos} onDraft={setDraft} />;
  };

  return (
    <main>
      {error && <p className="error" role="alert">{error}</p>}
      {screen()}
    </main>
  );
}
