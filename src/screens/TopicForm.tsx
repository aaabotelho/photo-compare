import { useState } from 'react';
import { go, type Draft, type Store } from '../App';
import type { Topic, Unit } from '../lib/types';
import { DeleteButton, Header } from '../ui';
import { ImportButton } from './ImportButton';

export function TopicForm({ store, topic, onDraft }: { store: Store; topic?: Topic; onDraft: (d: Draft) => void }) {
  const [name, setName] = useState(topic?.name ?? '');
  const [every, setEvery] = useState(String(topic?.every ?? 2));
  const [unit, setUnit] = useState<Unit>(topic?.unit ?? 'week');
  const [time, setTime] = useState(topic?.time ?? '10:00');
  const [error, setError] = useState('');
  const [id] = useState(() => topic?.id ?? crypto.randomUUID());

  const save = async (): Promise<string | null> => {
    const n = Number(every);
    if (!name.trim()) return setError('Give it a name first.'), null;
    if (!Number.isInteger(n) || n < 1 || n > 365) return setError('"How often" needs a whole number from 1 to 365.'), null;
    const ok = await store.save({
      topics: [{ id, name: name.trim(), every: n, unit, time: time || '10:00', ghost: topic?.ghost ?? 'last', createdAt: topic?.createdAt ?? Date.now() }],
    });
    return ok ? id : null;
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save().then((saved) => saved && go(topic ? `t--${saved}` : `t--${saved}--camera`));
      }}
    >
      <Header back={topic ? `#t--${topic.id}` : '#home'} title={topic ? 'Edit topic' : 'New topic'} />
      <label>
        What are you comparing?
        <input value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Monstera" maxLength={60} />
      </label>
      <fieldset>
        <legend>How often?</legend>
        <div className="row">
          <span>Every</span>
          <input className="short" type="number" inputMode="numeric" min={1} max={365} value={every} aria-label="Number" onChange={(e) => { setEvery(e.target.value); setError(''); }} />
          <select value={unit} aria-label="Days, weeks or months" onChange={(e) => setUnit(e.target.value as Unit)}>
            <option value="day">{every === '1' ? 'day' : 'days'}</option>
            <option value="week">{every === '1' ? 'week' : 'weeks'}</option>
            <option value="month">{every === '1' ? 'month' : 'months'}</option>
          </select>
        </div>
      </fieldset>
      <label>
        Reminder time
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {topic ? (
        <>
          <button className="primary">Save</button>
          <p className="hint">Changed how often or the time? Delete the old reminder in your calendar and add it again.</p>
          <DeleteButton
            label="Delete topic"
            question={`Delete "${topic.name}" and all its photos? This can't be undone.`}
            onDelete={() => void store.save({ deleteTopics: [topic.id], deletePhotos: store.photosOf(topic.id).map((p) => p.id) }).then((ok) => ok && go('home'))}
          />
        </>
      ) : (
        <>
          <button className="primary">Take first photo</button>
          <ImportButton
            label="Import first photo"
            onDraft={(d) => { go(`t--${d.topicId}`); onDraft(d); }}
            before={save}
          />
        </>
      )}
    </form>
  );
}
