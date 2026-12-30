import { t } from '../lib/i18n';
import { useState } from 'react';
import type { Store } from '../App';
import type { Ghost, Photo, Topic } from '../lib/types';
import { Choice } from '../ui';

/** The faint photo used to line up a new one. The choice is remembered for each topic. */
export function useGhost(store: Store, topic: Topic, photos: Photo[]) {
  const [choice, setChoice] = useState<Ghost>(topic.ghost);
  const [strength, setStrength] = useState(40);
  const choose = (ghost: Ghost) => {
    setChoice(ghost);
    void store.save({ topics: [{ ...topic, ghost }] });
  };
  const guide = choice === 'off' ? undefined : choice === 'first' ? photos[0] : photos.at(-1);
  return { choice, choose, strength, setStrength, guide };
}

export function GhostPicker({ ghost, photos }: { ghost: ReturnType<typeof useGhost>; photos: Photo[] }) {
  if (photos.length === 0) return null;
  return (
    <>
      <Choice
        label={t('lineUpWith')} value={ghost.choice} onChange={ghost.choose}
        options={[{ value: 'off', label: t('noGhost') }, { value: 'first', label: t('firstPhoto') }, { value: 'last', label: t('lastPhoto') }]}
      />
      {ghost.guide && (
        <label className="strength">
          {t('ghostStrength')}
          <input type="range" min={10} max={80} value={ghost.strength} onChange={(e) => ghost.setStrength(Number(e.target.value))} />
        </label>
      )}
    </>
  );
}
