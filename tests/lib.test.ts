import { describe, expect, it } from 'vitest';
import { cleanFolder, folderNames } from '../src/lib/folders';
import { needsBackup } from '../src/lib/lastBackup';
import { addInterval, agoText, dueText, nextDue } from '../src/lib/dates';
import { googleCalendarLink, repeatRule } from '../src/lib/reminder';
import { plan } from '../src/lib/notify';
import { makeBackup, readBackup } from '../src/lib/backup';
import { exifDay } from '../src/lib/photo';
import { pickLanguage, setLanguage, t } from '../src/lib/i18n';
import { messages } from '../src/lib/messages';
import type { Photo, Topic } from '../src/lib/types';

const topic: Topic = { id: 't1', name: 'Monstera, big', every: 2, unit: 'week', time: '10:00', ghost: 'last', createdAt: 1 };
const photo: Photo = { id: 'p1', topicId: 't1', takenOn: '2026-12-16', addedAt: 1, note: 'new leaf', blob: new Blob(['abc'], { type: 'image/jpeg' }) };

describe('languages', () => {
  it('follows the phone, or uses English', () => {
    expect(pickLanguage(['es-ES', 'en'])).toBe('es');
    expect(pickLanguage(['pt-BR'])).toBe('pt-BR');
    expect(pickLanguage(['pt'])).toBe('pt-PT');
    expect(pickLanguage(['ja-JP', 'fr-CA'])).toBe('fr');
    expect(pickLanguage(['ja-JP'])).toBe('en');
  });
  it('keeps every {value} in every language', () => {
    const values = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const texts of Object.values(messages)) {
      for (const [key, text] of Object.entries(texts)) expect(values(text), key).toBe(values(messages.en[key as keyof typeof messages.en]));
    }
  });
  it('writes days and dates in the chosen language', () => {
    setLanguage('es');
    expect(dueText('2027-01-02', '2026-12-30').text).toBe('Dentro de 3 días');
    expect(dueText('2026-12-29', '2026-12-30').text).toBe('1 día de retraso');
    expect(t('settings')).toBe('Ajustes');
    setLanguage('en');
  });
});

describe('dates', () => {
  it('adds intervals, also over short months and years', () => {
    expect(addInterval('2026-12-16', 2, 'week')).toBe('2026-12-30');
    expect(addInterval('2027-01-31', 1, 'month')).toBe('2027-02-28');
    expect(addInterval('2026-12-30', 10, 'day')).toBe('2027-01-09');
  });
  it('says when the next photo is due', () => {
    expect(nextDue(topic, [photo])).toBe('2026-12-30');
    expect(dueText('2026-12-30', '2026-12-30')).toEqual({ text: 'Due today', isDue: true });
    expect(dueText('2026-12-28', '2026-12-30').text).toBe('2 days late');
    expect(dueText('2027-01-02', '2026-12-30')).toEqual({ text: 'In 3 days', isDue: false });
  });
});

describe('reminders', () => {
  it('writes the repeat rule and does not skip short months', () => {
    expect(repeatRule(topic, '2026-12-30')).toBe('FREQ=WEEKLY;INTERVAL=2');
    expect(repeatRule({ ...topic, every: 1, unit: 'month' }, '2026-12-30')).toBe('FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29,30;BYSETPOS=-1');
  });
  it('makes a Google Calendar link that repeats', () => {
    const link = new URL(googleCalendarLink(topic, '2026-12-30', '')).searchParams;
    expect(link.get('recur')).toBe('RRULE:FREQ=WEEKLY;INTERVAL=2');
    expect(link.get('dates')).toBe('20261230T100000/20261230T101000');
  });
});

describe('notifications', () => {
  const at = (s: string) => new Date(s).getTime();
  const days = (list: ReturnType<typeof plan>) => list.slice(0, 3).map((p) => new Date(p.at).toLocaleString('sv'));
  it('are only for topics that asked for them', () => expect(plan([topic], [photo])).toEqual([]));
  it('stop when a topic is finished', () => expect(plan([{ ...topic, remind: true, finished: true }], [photo])).toEqual([]));
  it('start on the day a photo is due, and repeat until one is taken', () => {
    const on = { ...topic, remind: true };
    expect(days(plan([on], [photo], at('2026-12-20T12:00:00')))).toEqual(['2026-12-30 10:00:00', '2027-01-13 10:00:00', '2027-01-27 10:00:00']);
    expect(days(plan([on], [photo], at('2026-12-30T10:00:00')))[0]).toBe('2027-01-13 10:00:00');
  });
  it('never start in the past, also when a photo is very late', () => {
    expect(days(plan([{ ...topic, remind: true }], [{ ...photo, takenOn: '2026-10-02' }], at('2026-12-30T11:00:00')))[0]).toBe('2027-01-08 10:00:00');
  });
  it('keep the day of the month after a short month', () => {
    const monthly = { ...topic, remind: true, every: 1, unit: 'month' as const };
    expect(days(plan([monthly], [{ ...photo, takenOn: '2026-12-31' }], at('2027-01-01T00:00:00')))).toEqual(['2027-01-31 10:00:00', '2027-02-28 10:00:00', '2027-03-31 10:00:00']);
  });
});

describe('folders', () => {
  const inFolder = (folder?: string) => ({ ...topic, folder });
  it('are listed once, in order', () => expect(folderNames([inFolder('Teeth'), inFolder(), inFolder('Plants'), inFolder('Teeth')])).toEqual(['Plants', 'Teeth']));
  it('are not doubled by capitals or spaces', () => {
    expect(cleanFolder(' plants ', [inFolder('Plants')])).toBe('Plants');
    expect(cleanFolder('Hair', [inFolder('Plants')])).toBe('Hair');
    expect(cleanFolder('  ', [])).toBeUndefined();
  });
  it('are in the backup', async () => expect((await readBackup(await makeBackup([inFolder('Plants')], []))).topics[0].folder).toBe('Plants'));
});

describe('backup reminder', () => {
  const day = 86_400_000;
  const now = 1000 * day;
  const added = (...ago: number[]) => ago.map((d, i) => ({ ...photo, id: String(i), addedAt: now - d * day }));
  it('appears only when photos could be lost', () => {
    expect(needsBackup(added(20, 10, 1), null, now)).toBe(true);
    expect(needsBackup(added(5, 3, 1), null, now)).toBe(false);
    expect(needsBackup(added(20), null, now)).toBe(false);
    expect(needsBackup(added(90, 5), now - 40 * day, now)).toBe(true);
    expect(needsBackup(added(90), now - 40 * day, now)).toBe(false);
    expect(needsBackup(added(90, 5), now - 10 * day, now)).toBe(false);
  });
  it('says how long ago', () => {
    expect(agoText(now - day, now)).toBe('yesterday');
    expect(agoText(now - 61 * day, now)).toBe('2 months ago');
  });
});

describe('backup', () => {
  it('gives back the same topics and photos', async () => {
    const back = await readBackup(await makeBackup([{ ...topic, remind: true }], [photo]));
    expect(back.topics).toEqual([topic]);
    expect(back.photos[0]).toMatchObject({ id: 'p1', takenOn: '2026-12-16', note: 'new leaf' });
    expect(await back.photos[0].blob.text()).toBe('abc');
  });
  it('keeps finished topics finished', async () => {
    expect((await readBackup(await makeBackup([{ ...topic, finished: true }], []))).topics[0].finished).toBe(true);
  });
  it('refuses a file that is not a backup', async () => {
    await expect(readBackup(new Blob(['hello']))).rejects.toThrow();
  });
});

describe('photo date', () => {
  it('reads the day from EXIF', () => {
    const v = new DataView(new ArrayBuffer(100));
    v.setUint16(0, 0xffd8); v.setUint16(2, 0xffe1); v.setUint16(4, 90); v.setUint32(6, 0x45786966);
    const t = 12;
    v.setUint16(t, 0x4d4d); v.setUint16(t + 2, 42); v.setUint32(t + 4, 8);
    v.setUint16(t + 8, 1); v.setUint16(t + 10, 0x8769); v.setUint32(t + 18, 26);
    v.setUint16(t + 26, 1); v.setUint16(t + 28, 0x9003); v.setUint32(t + 36, 44);
    [...'2026:10:02 09:00:00'].forEach((c, i) => v.setUint8(t + 44 + i, c.charCodeAt(0)));
    expect(exifDay(v.buffer)).toBe('2026-10-02');
  });
  it('says null when there is no date', () => expect(exifDay(new ArrayBuffer(10))).toBeNull());
});
