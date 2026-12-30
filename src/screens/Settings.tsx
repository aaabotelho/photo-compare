import { useState } from 'react';
import { chosenLanguage, LANGUAGES, phoneLanguage, setLanguage, t, type Lang } from '../lib/i18n';
import { Header } from '../ui';

export function Settings({ onChange }: { onChange: () => void }) {
  const [choice, setChoice] = useState<Lang | null>(chosenLanguage);
  return (
    <>
      <Header back="#home" title={t('settings')} />
      <label>
        {t('language')}
        <select
          value={choice ?? ''}
          onChange={(e) => {
            const next = (e.target.value || null) as Lang | null;
            setLanguage(next);
            setChoice(next);
            onChange();
          }}
        >
          <option value="">{t('phoneLanguage', { name: LANGUAGES[phoneLanguage()] })}</option>
          {(Object.keys(LANGUAGES) as Lang[]).map((l) => <option key={l} value={l} lang={l}>{LANGUAGES[l]}</option>)}
        </select>
      </label>
    </>
  );
}
