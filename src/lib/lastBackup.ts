import type { Photo } from './types';

const SAVED = 'photo-compare-last-backup';
const DAY = 86_400_000;

export function lastBackup(): number | null {
  try {
    return Number(localStorage.getItem(SAVED)) || null;
  } catch {
    return null;
  }
}

export function backupDone(now = Date.now()) {
  try {
    localStorage.setItem(SAVED, String(now));
  } catch {
    // Not remembered: the app may suggest a backup too early
  }
}

/** Time to suggest a backup: there are photos that no backup has, and some weeks have passed */
export function needsBackup(photos: Photo[], last: number | null, now = Date.now()): boolean {
  const unsaved = photos.filter((p) => p.addedAt > (last ?? 0));
  if (unsaved.length === 0) return false;
  if (last === null) return unsaved.length >= 3 && now - Math.min(...unsaved.map((p) => p.addedAt)) > 14 * DAY;
  return now - last > 30 * DAY;
}
