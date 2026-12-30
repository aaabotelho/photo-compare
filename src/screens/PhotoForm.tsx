import { t } from '../lib/i18n';
import { useState } from 'react';
import { go, type Draft, type Store } from '../App';
import { showDay, today } from '../lib/dates';
import type { Photo } from '../lib/types';
import { BlobImage, ConfirmButton, Header } from '../ui';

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
      <Header back={photo ? `#t--${photo.topicId}` : undefined} title={photo ? showDay(photo.takenOn) : t('keepAsk')} />
      <BlobImage blob={source.blob} alt={t('thePhoto')} className="full" />
      <label>
        {t('date')}
        <input type="date" value={takenOn} max={today()} onChange={(e) => setTakenOn(e.target.value)} />
      </label>
      <label>
        {t('note')}
        <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder={t('noteExample')} />
      </label>
      <button className="primary" disabled={saving}>{photo ? t('save') : t('keepPhoto')}</button>
      {photo ? (
        <ConfirmButton danger confirm={t('delete')} label={t('deletePhoto')} question={t('deletePhotoAsk')} onConfirm={() => void store.save({ deletePhotos: [photo.id] }).then((ok) => ok && onClose())} />
      ) : (
        <button type="button" onClick={onClose}>{t('discard')}</button>
      )}
    </form>
  );
}
