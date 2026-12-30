import { strFromU8, strToU8, unzip, zip, type Zippable } from 'fflate';
import type { Photo, Topic } from './types';

/** A normal .zip: data.json plus the photos as .jpg files, so it is useful even without this app */
export async function makeBackup(topics: Topic[], photos: Photo[]): Promise<Blob> {
  const files: Zippable = {
    'data.json': strToU8(JSON.stringify({ version: 1, topics: topics.map(({ remind: _remind, ...rest }) => rest), photos: photos.map(({ blob: _blob, ...rest }) => rest) }, null, 2)),
  };
  for (const p of photos) files[`photos/${p.id}.jpg`] = [new Uint8Array(await p.blob.arrayBuffer()), { level: 0 }];
  const bytes = await new Promise<Uint8Array>((ok, no) => zip(files, (e, data) => (e ? no(e) : ok(data))));
  return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/zip' });
}

const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export async function readBackup(file: Blob): Promise<{ topics: Topic[]; photos: Photo[] }> {
  const input = new Uint8Array(await file.arrayBuffer());
  const files = await new Promise<Record<string, Uint8Array>>((ok, no) => unzip(input, (e, data) => (e ? no(e) : ok(data))));
  if (!files['data.json']) throw new Error('No data.json in this file');
  const data = JSON.parse(strFromU8(files['data.json']));
  if (data.version !== 1 || !Array.isArray(data.topics) || !Array.isArray(data.photos)) throw new Error('Unknown backup');

  const topics: Topic[] = data.topics
    .filter((t: Topic) => typeof t.id === 'string' && typeof t.name === 'string')
    .map((t: Topic) => ({
      id: t.id,
      name: t.name,
      every: Number.isInteger(t.every) && t.every > 0 && t.every < 1000 ? t.every : 1,
      unit: ['day', 'week', 'month'].includes(t.unit) ? t.unit : 'week',
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(t.time) ? t.time : '10:00',
      ghost: ['off', 'first', 'last'].includes(t.ghost) ? t.ghost : 'last',
      ...(typeof t.folder === 'string' && t.folder.trim() ? { folder: t.folder.trim().slice(0, 40) } : {}),
      ...(t.finished === true ? { finished: true } : {}),
      createdAt: Number(t.createdAt) || Date.now(),
    }));
  const known = new Set(topics.map((t) => t.id));
  const photos: Photo[] = data.photos
    .filter((p: Photo) => typeof p.id === 'string' && known.has(p.topicId) && isDay(p.takenOn) && files[`photos/${p.id}.jpg`])
    .map((p: Photo) => ({
      id: p.id,
      topicId: p.topicId,
      takenOn: p.takenOn,
      addedAt: Number(p.addedAt) || Date.now(),
      note: String(p.note ?? ''),
      blob: new Blob([files[`photos/${p.id}.jpg`] as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }),
    }));
  return { topics, photos };
}
