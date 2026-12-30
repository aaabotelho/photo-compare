import { useEffect, useState } from 'react';
import { apartText, showDay } from '../lib/dates';
import { t } from '../lib/i18n';
import type { Photo, Topic } from '../lib/types';
import { BlobImage, Header } from '../ui';

/** All photos of a topic, from the first to the last, like a short film */
export function Play({ topic, photos }: { topic: Topic; photos: Photo[] }) {
  const end = photos.length - 1;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  // About 8 seconds in all, but never too fast or too slow to see
  const pause = Math.min(1000, Math.max(200, 8000 / photos.length));

  useEffect(() => {
    if (!playing) return;
    if (at >= end) return setPlaying(false);
    const wait = setTimeout(() => setAt(at + 1), pause);
    return () => clearTimeout(wait);
  }, [playing, at, end, pause]);

  const photo = photos[at];
  if (!photo) return <Header back={`#t--${topic.id}`} title={topic.name} />;
  return (
    <div className="play">
      <Header back={`#t--${topic.id}`} title={topic.name} />
      <div className="frame">
        {/* The next photo is already there, hidden, so there is no flash between them */}
        {photos.slice(Math.max(0, at - 1), at + 3).map((p) => (
          <BlobImage key={p.id} blob={p.blob} alt={p === photo ? t('photoOf', { date: showDay(p.takenOn) }) : ''} style={{ visibility: p === photo ? 'visible' : 'hidden' }} />
        ))}
        <span className="tag">{showDay(photo.takenOn)}</span>
        <span className="tag right">{at + 1} / {photos.length}</span>
      </div>
      <input
        type="range" min={0} max={end} value={at} aria-label={t('choosePhoto')} aria-valuetext={showDay(photo.takenOn)}
        onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)); }}
      />
      <button type="button" className="primary" onClick={() => { if (!playing && at >= end) setAt(0); setPlaying(!playing); }}>
        {playing ? t('pause') : t('play')}
      </button>
      <p className="hint">{at > 0 ? apartText(photos[0].takenOn, photo.takenOn) : ' '}</p>
      {photo.note && <p>{photo.note}</p>}
    </div>
  );
}
