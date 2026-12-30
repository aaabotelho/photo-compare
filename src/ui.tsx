import { t } from './lib/i18n';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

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

const ICONS = {
  settings: 'M10.1 5.1L10.4 2.5L13.6 2.5L13.9 5.1L15.5 5.7L17.5 4.2L19.8 6.5L18.3 8.5L18.9 10.1L21.5 10.4L21.5 13.6L18.9 13.9L18.3 15.5L19.8 17.5L17.5 19.8L15.5 18.3L13.9 18.9L13.6 21.5L10.4 21.5L10.1 18.9L8.5 18.3L6.5 19.8L4.2 17.5L5.7 15.5L5.1 13.9L2.5 13.6L2.5 10.4L5.1 10.1L5.7 8.5L4.2 6.5L6.5 4.2L8.5 5.7ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  edit: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4',
};

/** A link shown as an icon. `label` is what screen readers say. */
export const IconLink = ({ icon, label, href }: { icon: keyof typeof ICONS; label: string; href: string }) => (
  <a className="icon" href={href} aria-label={label} title={label}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[icon]} /></svg>
  </a>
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

/** A button that asks in a pop-up before it does something. `confirm` is the button that goes ahead. */
export function ConfirmButton({ label, question, confirm, danger = false, onConfirm }: {
  label: string; question: string; confirm: string; danger?: boolean; onConfirm: () => void;
}) {
  const popup = useRef<HTMLDialogElement>(null);
  const text = useId();
  const close = () => popup.current?.close();
  return (
    <>
      <button type="button" className={danger ? 'danger' : undefined} onClick={() => popup.current?.showModal()}>{label}</button>
      {/* A tap on the dialog itself, and not on what is in it, is a tap outside the box */}
      <dialog ref={popup} aria-labelledby={text} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div>
          <p id={text}>{question}</p>
          <div className="row">
            <button type="button" autoFocus onClick={close}>{t('cancel')}</button>
            <button type="button" className={danger ? 'danger solid' : 'primary'} onClick={() => { close(); onConfirm(); }}>{confirm}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
