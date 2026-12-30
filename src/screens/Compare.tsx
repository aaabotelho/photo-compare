import { useState } from 'react';
import { apartText, showDay } from '../lib/dates';
import type { Photo, Topic } from '../lib/types';
import { BlobImage, Choice, Header } from '../ui';
import { PanZoom, START_VIEW, viewTransform, type View } from './PanZoom';

type Side = 'before' | 'after';

/** Two photos of one topic, under a slider or side by side. Each can be zoomed and moved to line them up. */
export function Compare({ topic, photos }: { topic: Topic; photos: Photo[] }) {
  const [picked, setPicked] = useState({ before: photos[0]?.id, after: photos.at(-1)?.id });
  const [layout, setLayout] = useState<'slider' | 'side'>('slider');
  const [split, setSplit] = useState(50);
  const [views, setViews] = useState({ before: START_VIEW, after: START_VIEW });
  const [moving, setMoving] = useState<Side>('before');

  const before = photos.find((p) => p.id === picked.before) ?? photos[0];
  const after = photos.find((p) => p.id === picked.after) ?? photos.at(-1);
  if (photos.length < 2 || !before || !after) {
    return (
      <>
        <Header back={`#t--${topic.id}`} title="Compare" />
        <p className="empty">You need two photos to compare.</p>
      </>
    );
  }

  /** The older photo is always "before": picking them the other way round swaps them */
  const pick = (side: Side, id: string) => {
    const next = { before: before.id, after: after.id, [side]: id };
    const at = (x: string) => photos.findIndex((p) => p.id === x);
    setPicked(at(next.before) > at(next.after) ? { before: next.after, after: next.before } : next);
    setViews({ before: START_VIEW, after: START_VIEW });
  };
  const setView = (side: Side) => (v: View) => setViews((now) => ({ ...now, [side]: v }));

  const image = (side: Side) => {
    const photo = side === 'before' ? before : after;
    return <BlobImage blob={photo.blob} alt={`${side === 'before' ? 'Before' : 'After'}: ${showDay(photo.takenOn)}`} style={{ transform: viewTransform(views[side]) }} />;
  };
  const select = (side: Side, value: string) => (
    <label>
      {side === 'before' ? 'Before' : 'After'}
      <select value={value} onChange={(e) => pick(side, e.target.value)}>
        {photos.map((p) => <option key={p.id} value={p.id}>{showDay(p.takenOn)}{p.note && ` · ${p.note}`}</option>)}
      </select>
    </label>
  );

  return (
    <div className="compare">
      <Header back={`#t--${topic.id}`} title={topic.name} />
      <div className="pair">{select('before', before.id)}{select('after', after.id)}</div>
      <Choice label="View" value={layout} onChange={setLayout} options={[{ value: 'slider', label: 'Slider' }, { value: 'side', label: 'Side by side' }]} />

      {layout === 'slider' ? (
        <>
          <div className="frame">
            {image('after')}
            <div className="clip" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>{image('before')}</div>
            <div className="selected" style={moving === 'before' ? { left: 0, width: `${split}%` } : { left: `${split}%`, right: 0 }} />
            <div className="divider" style={{ left: `${split}%` }} />
            <PanZoom view={views[moving]} onChange={setView(moving)} onTap={(x) => setMoving(x * 100 < split ? 'before' : 'after')} label={`Move and zoom the ${moving} photo`} />
            <span className="tag">{showDay(before.takenOn)}</span>
            <span className="tag right">{showDay(after.takenOn)}</span>
          </div>
          <input type="range" min={0} max={100} value={split} aria-label="How much of each photo you see" onChange={(e) => setSplit(Number(e.target.value))} />
        </>
      ) : (
        <div className="pair">
          {(['before', 'after'] as const).map((side) => (
            <div key={side} className="frame">
              {image(side)}
              <PanZoom view={views[side]} onChange={setView(side)} label={`Move and zoom the ${side} photo`} />
              <span className="tag">{showDay((side === 'before' ? before : after).takenOn)}</span>
            </div>
          ))}
        </div>
      )}
      <div className="row between">
        <strong>{apartText(before.takenOn, after.takenOn)}</strong>
        <button type="button" className="plain" onClick={() => setViews({ before: START_VIEW, after: START_VIEW })}>Reset zoom</button>
      </div>
      <p className="hint">{layout === 'slider' ? 'Not lined up? Tap a photo to choose it, then pinch or drag.' : 'Not lined up? Pinch or drag each photo.'}</p>
    </div>
  );
}
