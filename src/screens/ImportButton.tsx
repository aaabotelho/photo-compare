import { useRef, useState } from 'react';
import type { Draft } from '../App';
import { readImport } from '../lib/photo';

/** Picks a photo from the phone. `before` runs first and gives the topic it belongs to (null = stop). */
export function ImportButton({ label, before, onDraft, camera = false }: {
  label: string; before: () => Promise<string | null>; onDraft: (d: Draft) => void; camera?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  const choose = async (file: File) => {
    try {
      const read = await readImport(file);
      const topicId = await before();
      if (topicId) onDraft({ topicId, align: true, ...read });
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <button type="button" onClick={() => { setFailed(false); input.current?.click(); }}>{label}</button>
      <input
        ref={input} type="file" accept="image/*" hidden aria-label={label} {...(camera ? { capture: 'environment' as const } : {})}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void choose(file);
        }}
      />
      {failed && <p className="error" role="alert">This photo could not be opened. Try a JPG or PNG.</p>}
    </>
  );
}
