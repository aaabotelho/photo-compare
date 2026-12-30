import { useCallback, useEffect, useRef, useState } from 'react';
import type { Draft, Store } from '../App';
import { showDay, today } from '../lib/dates';
import { canvasToJpeg } from '../lib/photo';
import type { Photo, Topic } from '../lib/types';
import { BlobImage, Header } from '../ui';
import { GhostPicker, useGhost } from './Ghost';
import { ImportButton } from './ImportButton';

/**
 * The live camera, with the first or the last photo shown faintly on top so the new one can be
 * lined up with it. The ghost is only a guide: it is never part of the saved photo.
 */
export function Camera({ store, topic, photos, onDraft }: { store: Store; topic: Topic; photos: Photo[]; onDraft: (d: Draft) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [status, setStatus] = useState<'starting' | 'ready' | 'failed'>('starting');
  const ghost = useGhost(store, topic, photos);
  const { guide, strength } = ghost;
  const [grid, setGrid] = useState(false);
  const [timer, setTimer] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let gone = false;
    setStatus('starting');
    (async () => {
      try {
        const got = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 2560 }, height: { ideal: 1920 }, aspectRatio: { ideal: 4 / 3 } },
        });
        if (gone) return got.getTracks().forEach((t) => t.stop());
        stream = got;
        video.current!.srcObject = got;
        await video.current!.play();
        if (!gone) setStatus('ready');
      } catch {
        if (!gone) setStatus('failed');
      }
    })();
    return () => {
      gone = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  const shoot = useCallback(async () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    // Save exactly the 3:4 part that is on the screen, so it matches the ghost
    const width = Math.min(v.videoWidth, (v.videoHeight * 3) / 4);
    const height = (width * 4) / 3;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width);
    canvas.height = Math.round(height);
    canvas.getContext('2d')!.drawImage(v, (v.videoWidth - width) / 2, (v.videoHeight - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
    onDraft({ topicId: topic.id, blob: await canvasToJpeg(canvas), takenOn: today() });
  }, [onDraft, topic.id]);

  useEffect(() => {
    if (count === 0) return;
    const wait = setTimeout(() => {
      setCount(count - 1);
      if (count === 1) void shoot();
    }, 1000);
    return () => clearTimeout(wait);
  }, [count, shoot]);

  const mirror = facing === 'user' ? { transform: 'scaleX(-1)' } : undefined;

  if (status === 'failed') {
    return (
      <>
        <Header back={`#t--${topic.id}`} title={topic.name} />
        <div className="empty">
          <h2>The camera can't be opened here</h2>
          <p>Allow the camera for this app in your phone's settings, then come back. Or use the phone's own camera and line the photo up afterwards.</p>
        </div>
        <ImportButton camera label="Use the phone's camera" before={async () => topic.id} onDraft={onDraft} />
      </>
    );
  }

  return (
    <div className="camera">
      <Header back={`#t--${topic.id}`} title={topic.name} />
      <div className="frame">
        <video ref={video} playsInline muted autoPlay style={mirror} />
        {guide && <BlobImage blob={guide.blob} alt="" className="ghost" style={{ opacity: strength / 100, ...mirror }} />}
        {grid && <div className="lines" aria-hidden="true" />}
        {guide && <span className="tag">{showDay(guide.takenOn)}</span>}
        <div className="count" aria-live="assertive">{count > 0 && count}</div>
      </div>

      <GhostPicker ghost={ghost} photos={photos} />

      <div className="controls">
        <button type="button" aria-pressed={timer} onClick={() => setTimer(!timer)}>Timer 3 s</button>
        <button type="button" className="shutter" aria-label="Take photo" disabled={status !== 'ready' || count > 0} onClick={() => (timer ? setCount(3) : void shoot())} />
        <span className="column">
          <button type="button" aria-pressed={grid} onClick={() => setGrid(!grid)}>Grid</button>
          <button type="button" onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Flip</button>
        </span>
      </div>
    </div>
  );
}
