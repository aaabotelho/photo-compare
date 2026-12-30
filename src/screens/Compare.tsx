import { t } from '../lib/i18n';
import { useRef, useState } from 'react';
import { apartText, showDay } from '../lib/dates';
import { comparisonPicture, sharePicture } from '../lib/share';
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
  const [adjusting, setAdjusting] = useState(false);
  const [sharing, setSharing] = useState<'' | 'working' | 'failed'>('');
  const dragging = useRef(false);

  const before = photos.find((p) => p.id === picked.before) ?? photos[0];
  const after = photos.find((p) => p.id === picked.after) ?? photos.at(-1);
  if (photos.length < 2 || !before || !after) {
    return (
      <>
        <Header back={`#t--${topic.id}`} title={t('compare')} />
        <p className="empty">{t('needTwo')}</p>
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

  const share = async () => {
    setSharing('working');
    try {
      const side = (which: Side, photo: Photo) => ({ blob: photo.blob, view: views[which], label: showDay(photo.takenOn) });
      const picture = await comparisonPicture(side('before', before), side('after', after), apartText(before.takenOn, after.takenOn));
      await sharePicture(picture, `${topic.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'photos'} ${before.takenOn} ${after.takenOn}.jpg`);
      setSharing('');
    } catch {
      setSharing('failed');
    }
  };
  const moveLine = (e: React.PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect();
    setSplit(Math.round(Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100))));
  };

  const image = (side: Side) => {
    const photo = side === 'before' ? before : after;
    return <BlobImage blob={photo.blob} alt={`${t(side)}: ${showDay(photo.takenOn)}`} style={{ transform: viewTransform(views[side]) }} />;
  };
  const select = (side: Side, value: string) => (
    <label>
      {t(side)}
      <select value={value} onChange={(e) => pick(side, e.target.value)}>
        {photos.map((p) => <option key={p.id} value={p.id}>{showDay(p.takenOn)}{p.note && ` · ${p.note}`}</option>)}
      </select>
    </label>
  );

  return (
    <div className="compare">
      <Header back={`#t--${topic.id}`} title={topic.name} />
      <div className="pair">{select('before', before.id)}{select('after', after.id)}</div>
      <Choice label={t('view')} value={layout} onChange={setLayout} options={[{ value: 'slider', label: t('slider') }, { value: 'side', label: t('sideBySide') }]} />

      {layout === 'slider' ? (
        <>
          <div className="frame">
            {image('after')}
            <div className="clip" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>{image('before')}</div>
            {adjusting && <div className="selected" style={moving === 'before' ? { left: 0, width: `${split}%` } : { left: `${split}%`, right: 0 }} />}
            <div className="divider" style={{ left: `${split}%` }}>{!adjusting && <span className="handle" aria-hidden="true" />}</div>
            {adjusting ? (
              <PanZoom view={views[moving]} onChange={setView(moving)} onTap={(x) => setMoving(x * 100 < split ? 'before' : 'after')} label={t(moving === 'before' ? 'moveBefore' : 'moveAfter')} />
            ) : (
              <div
                className="slide" role="slider" tabIndex={0} aria-label={t('howMuch')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={split}
                onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); moveLine(e); }}
                onPointerMove={(e) => { if (dragging.current) moveLine(e); }}
                onPointerUp={() => { dragging.current = false; }}
                onPointerCancel={() => { dragging.current = false; }}
                onKeyDown={(e) => {
                  const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
                  if (!step) return;
                  e.preventDefault();
                  setSplit(Math.min(100, Math.max(0, split + step)));
                }}
              />
            )}
            <span className="tag">{showDay(before.takenOn)}</span>
            <span className="tag right">{showDay(after.takenOn)}</span>
          </div>
        </>
      ) : (
        <div className="pair">
          {(['before', 'after'] as const).map((side) => (
            <div key={side} className="frame">
              {image(side)}
              {adjusting && <PanZoom view={views[side]} onChange={setView(side)} label={t(side === 'before' ? 'moveBefore' : 'moveAfter')} />}
              <span className="tag">{showDay((side === 'before' ? before : after).takenOn)}</span>
            </div>
          ))}
        </div>
      )}
      <strong className="center">{apartText(before.takenOn, after.takenOn)}</strong>
      {(adjusting || layout === 'slider') && <p className="hint center">{adjusting ? t(layout === 'slider' ? 'hintSlider' : 'hintSide') : t('dragLine')}</p>}
      <div className="row">
        <button type="button" aria-pressed={adjusting} onClick={() => setAdjusting(!adjusting)}>{adjusting ? t('done') : t('adjust')}</button>
        {adjusting
          ? <button type="button" onClick={() => setViews({ before: START_VIEW, after: START_VIEW })}>{t('resetZoom')}</button>
          : <button type="button" className="primary" disabled={sharing === 'working'} onClick={() => void share()}>{t('share')}</button>}
      </div>
      {sharing === 'failed' && <p className="error" role="alert">{t('shareFailed')}</p>}
    </div>
  );
}
