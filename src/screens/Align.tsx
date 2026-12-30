import { useState } from 'react';
import type { Store } from '../App';
import { showDay } from '../lib/dates';
import { cropTo } from '../lib/photo';
import type { Photo, Topic } from '../lib/types';
import { BlobImage, Header } from '../ui';
import { GhostPicker, useGhost } from './Ghost';
import { PanZoom, START_VIEW, viewTransform, type View } from './PanZoom';

/** Freer than in Compare: the photo may be made smaller than the frame, to match one taken from further away */
const clamp = (v: View): View => {
  const limit = (n: number) => Math.min(1.5, Math.max(-1.5, n));
  return { zoom: Math.min(4, Math.max(0.4, v.zoom)), x: limit(v.x), y: limit(v.y) };
};

/** An imported photo: move, zoom and turn it under the ghost of the first or last photo */
export function Align({ store, topic, photos, blob, onDone, onCancel }: {
  store: Store; topic: Topic; photos: Photo[]; blob: Blob; onDone: (blob: Blob) => void; onCancel: () => void;
}) {
  const ghost = useGhost(store, topic, photos);
  const [view, setView] = useState(START_VIEW);
  const [turn, setTurn] = useState(0);
  const [state, setState] = useState<'' | 'working' | 'failed'>('');

  const use = async () => {
    setState('working');
    try {
      onDone(await cropTo(blob, view, turn));
    } catch {
      setState('failed');
    }
  };

  return (
    <div className="align">
      <Header title="Line it up" />
      <div className="frame">
        <BlobImage blob={blob} alt="The imported photo" style={{ transform: `${viewTransform(view)} rotate(${turn}deg)` }} />
        {ghost.guide && <BlobImage blob={ghost.guide.blob} alt="" className="ghost" style={{ opacity: ghost.strength / 100 }} />}
        <PanZoom view={view} onChange={setView} clamp={clamp} label="Move and zoom the imported photo" />
        {ghost.guide && <span className="tag">{showDay(ghost.guide.takenOn)}</span>}
      </div>
      <p className="hint">Drag and pinch your photo until it matches the ghost.</p>
      <GhostPicker ghost={ghost} photos={photos} />
      <label className="strength">
        Turn
        <input type="range" min={-20} max={20} step={0.5} value={turn} onChange={(e) => setTurn(Number(e.target.value))} />
      </label>
      {state === 'failed' && <p className="error" role="alert">The photo could not be saved like this. Try "Skip".</p>}
      <button type="button" className="primary" disabled={state === 'working'} onClick={() => void use()}>Use this position</button>
      <div className="row">
        <button type="button" onClick={() => onDone(blob)}>Skip</button>
        <button type="button" onClick={() => { setView(START_VIEW); setTurn(0); }}>Reset</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
