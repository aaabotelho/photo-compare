import { language } from './i18n';
import type { Topic } from './types';

/** A folder is only a name written on its topics, so an empty folder doesn't exist */
export const folderNames = (topics: Topic[]): string[] =>
  [...new Set(topics.flatMap((x) => (x.folder ? [x.folder] : [])))].sort((a, b) => a.localeCompare(b, language()));

/** "plants " is the same folder as "Plants": gives the name already in use, or undefined for no folder */
export function cleanFolder(name: string, topics: Topic[]): string | undefined {
  const wanted = name.trim();
  if (!wanted) return undefined;
  return folderNames(topics).find((f) => f.toLocaleLowerCase() === wanted.toLocaleLowerCase()) ?? wanted;
}

const SAVED = 'photo-compare-closed-folders';

export function closedFolders(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED) ?? '[]');
    return Array.isArray(saved) ? saved.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveClosedFolders(names: string[]) {
  try {
    localStorage.setItem(SAVED, JSON.stringify(names));
  } catch {
    // Not remembered: the folders are open next time
  }
}
