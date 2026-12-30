import { describe, expect, it } from 'vitest';
import { addInterval, dueText, nextDue } from '../src/lib/dates';
import { calendarFile, calendarRoute, firstReminder, googleCalendarLink, repeatRule } from '../src/lib/reminder';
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
  it('never starts in the past', () => {
    expect(firstReminder(topic, '2026-12-01', new Date('2026-12-30T09:00:00'))).toBe('2026-12-30');
    expect(firstReminder(topic, '2026-12-01', new Date('2026-12-30T11:00:00'))).toBe('2026-12-31');
    expect(firstReminder(topic, '2027-01-05', new Date('2026-12-30T11:00:00'))).toBe('2027-01-05');
  });
  it('writes the repeat rule and does not skip short months', () => {
    expect(repeatRule(topic, '2026-12-30')).toBe('FREQ=WEEKLY;INTERVAL=2');
    expect(repeatRule({ ...topic, every: 1, unit: 'month' }, '2026-12-30')).toBe('FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=28,29,30;BYSETPOS=-1');
  });
  it('makes a calendar file and a Google link', () => {
    const ics = calendarFile(topic, '2026-12-30', 'https://example.com/');
    expect(ics).toContain('DTSTART:20261230T100000\r\n');
    expect(ics).toContain('DTEND:20261230T101000\r\n');
    expect(ics).toContain('SUMMARY:Take a photo: Monstera\\, big');
    expect(new URL(googleCalendarLink(topic, '2026-12-30', '')).searchParams.get('recur')).toBe('RRULE:FREQ=WEEKLY;INTERVAL=2');
  });
});

describe('calendar file route', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1';
  const at = (userAgent: string, more = {}) => calendarRoute({ userAgent, touchPoints: 5, installed: false, inFrame: false, ...more });
  it('depends on the phone and on how the app was opened', () => {
    expect(at(iphone)).toBe('preview');
    expect(at(iphone, { installed: true })).toBe('share');
    expect(at(iphone.replace('Version/26.0', 'CriOS/140.0'))).toBe('share');
    expect(at(iphone, { inFrame: true })).toBe('download');
    expect(at('Mozilla/5.0 (Linux; Android 16) Chrome/140.0 Mobile', { installed: true })).toBe('download');
  });
});

describe('backup', () => {
  it('gives back the same topics and photos', async () => {
    const back = await readBackup(await makeBackup([topic], [photo]));
    expect(back.topics).toEqual([topic]);
    expect(back.photos[0]).toMatchObject({ id: 'p1', takenOn: '2026-12-16', note: 'new leaf' });
    expect(await back.photos[0].blob.text()).toBe('abc');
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
