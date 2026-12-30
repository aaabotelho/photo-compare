import { t } from './lib/i18n';
import { useEffect, useState, type ReactNode } from 'react';

export function BlobImage({ blob, alt, className, style }: { blob: Blob; alt: string; className?: string; style?: React.CSSProperties }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(blob);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [blob]);
  return url ? <img src={url} alt={alt} className={className} style={style} draggable={false} /> : null;
}

export const Header = ({ back, title, children }: { back?: string; title: string; children?: ReactNode }) => (
  <header>
    {back !== undefined && <a className="back" href={back} aria-label={t('back')}>‹</a>}
    <h1>{title}</h1>
    {children}
  </header>
);

export function Choice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Asks once more before deleting, in the page itself */
export function DeleteButton({ label, question, onDelete }: { label: string; question: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="danger" onClick={() => setAsking(true)}>{label}</button>;
  return (
    <div className="ask">
      <p>{question}</p>
      <div className="row">
        <button type="button" onClick={() => setAsking(false)}>{t('keep')}</button>
        <button type="button" className="danger" onClick={onDelete}>{t('delete')}</button>
      </div>
    </div>
  );
}
