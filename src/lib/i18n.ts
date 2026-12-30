import { messages, type Key } from './messages';

/** Languages of the app, each with its own name. To add one, add it here and in messages.ts. */
export const LANGUAGES = {
  en: 'English',
  ca: 'Català',
  de: 'Deutsch',
  es: 'Español',
  fr: 'Français',
  it: 'Italiano',
  nl: 'Nederlands',
  'pt-BR': 'Português (Brasil)',
  'pt-PT': 'Português (Portugal)',
} as const;
export type Lang = keyof typeof LANGUAGES;

const SAVED = 'photo-compare-language';
const isLang = (v: string | null): v is Lang => v !== null && Object.hasOwn(LANGUAGES, v);

/** The first of the phone's languages that the app has, or English */
export function pickLanguage(wanted: readonly string[]): Lang {
  for (const tag of wanted) {
    const exact = (Object.keys(LANGUAGES) as Lang[]).find((l) => l.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'pt') return 'pt-PT';
    if (isLang(base)) return base;
  }
  return 'en';
}

export const phoneLanguage = () => pickLanguage(navigator.languages ?? [navigator.language]);

/** The language chosen in Settings, or null to follow the phone */
export function chosenLanguage(): Lang | null {
  try {
    const saved = localStorage.getItem(SAVED);
    return isLang(saved) ? saved : null;
  } catch {
    return null;
  }
}

let current: Lang = chosenLanguage() ?? phoneLanguage();
export const language = () => current;

export function setLanguage(choice: Lang | null) {
  try {
    if (choice) localStorage.setItem(SAVED, choice);
    else localStorage.removeItem(SAVED);
  } catch {
    // Not saved: the choice lasts until the app is closed
  }
  current = choice ?? phoneLanguage();
}

/** For dates: English follows the phone's own kind of English (30 Dec or Dec 30) */
export const locale = () => {
  const own = navigator.languages?.find((l) => pickLanguage([l]) === current && l.toLowerCase().startsWith(current.slice(0, 2)));
  return own ?? current;
};

export function t(key: Key, values: Record<string, string | number> = {}): string {
  return messages[current][key].replace(/\{(\w+)\}/g, (all, name: string) => String(values[name] ?? all));
}

export const isOne = (n: number) => new Intl.PluralRules(current).select(n) === 'one';
