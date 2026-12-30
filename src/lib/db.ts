import type { Photo, Topic } from './types';

/** Everything is saved in the browser's own database (IndexedDB). Nothing is sent anywhere. */
const open = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('photo-compare', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('topics', { keyPath: 'id' });
    request.result.createObjectStore('photos', { keyPath: 'id' });
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
open.catch(() => undefined);

export async function loadAll(): Promise<{ topics: Topic[]; photos: Photo[] }> {
  const db = await open;
  const read = <T>(store: string) =>
    new Promise<T[]>((resolve, reject) => {
      const request = db.transaction(store).objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () => reject(request.error);
    });
  const [topics, photos] = await Promise.all([read<Topic>('topics'), read<Photo>('photos')]);
  return { topics, photos };
}

/** Saves and deletes in one go: either all of it happens or none of it */
export async function write(change: { topics?: Topic[]; photos?: Photo[]; deleteTopics?: string[]; deletePhotos?: string[] }) {
  const db = await open;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['topics', 'photos'], 'readwrite');
    const topics = tx.objectStore('topics');
    const photos = tx.objectStore('photos');
    change.topics?.forEach((t) => topics.put(t));
    change.photos?.forEach((p) => photos.put(p));
    change.deleteTopics?.forEach((id) => topics.delete(id));
    change.deletePhotos?.forEach((id) => photos.delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
