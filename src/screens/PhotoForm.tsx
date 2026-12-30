import { useState } from 'react';
import { go, type Draft, type Store } from '../App';
import { showDay, today } from '../lib/dates';
import type { Photo } from '../lib/types';
import { BlobImage, DeleteButton, Header } from '../ui';

/** Check a new photo before keeping it, or change the date and note of a saved one */
export function PhotoForm({ store, draft, photo, onClose }: { store: Store; draft?: Draft; photo?: Photo; onClose: () => void }) {
  const source = (photo ?? draft)!;
  const [takenOn, setTakenOn] = useState(source.takenOn);
  const [note, setNote] = useState(photo?.note ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    const ok = await store.save({
      photos: [{
        id: photo?.id ?? crypto.randomUUID(), topicId: source.topicId, blob: source.blob,
        takenOn: takenOn || source.takenOn, note: note.trim(), addedAt: photo?.addedAt ?? Date.now(),
      }],
    });
    setSaving(false);
    if (!ok) return;
    if (draft) go(`t--${source.topicId}`);
    onClose();
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <Header back={photo ? `#t--${photo.topicId}` : undefined} title={photo ? showDay(photo.takenOn) : 'Keep this photo?'} />
      <BlobImage blob={source.blob} alt="The photo" className="full" />
      <label>
        Date
        <input type="date" value={takenOn} max={today()} onChange={(e) => setTakenOn(e.target.value)} />
      </label>
      <label>
        Note (optional)
        <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="New leaf, aligner 8, repainted…" />
      </label>
      <button className="primary" disabled={saving}>{photo ? 'Save' : 'Keep photo'}</button>
      {photo ? (
        <DeleteButton label="Delete photo" question="Delete this photo? This can't be undone." onDelete={() => void store.save({ deletePhotos: [photo.id] }).then((ok) => ok && onClose())} />
      ) : (
        <button type="button" onClick={onClose}>Discard</button>
      )}
    </form>
  );
}
