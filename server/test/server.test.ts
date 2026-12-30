import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
// @ts-expect-error no types
import * as ece from 'http_ece';
import { Miniflare, Response } from 'miniflare';
import { afterAll, beforeAll, expect, it } from 'vitest';

/** Runs the real server on this computer, with a pretend push service in place of Apple's and Google's */
const APP = 'https://aaabotelho.github.io';
let mf: Miniflare;
let status = 201;
const sent: { url: string; headers: Record<string, string>; body: Buffer }[] = [];

const phone = createECDH('prime256v1');
phone.generateKeys();
const auth = randomBytes(16);
const subscription = (name: string, host = 'web.push.apple.com') => ({
  endpoint: `https://${host}/${name}`,
  keys: { p256dh: phone.getPublicKey('base64url'), auth: auth.toString('base64url') },
});

beforeAll(async () => {
  mf = new Miniflare({
    modules: true,
    script: readFileSync('dist/index.js', 'utf8'),
    compatibilityDate: '2026-07-01',
    bindings: { APP_URL: `${APP}/photo-compare/` },
    durableObjects: { DEVICES: { className: 'Device', useSQLite: true }, KEYS: { className: 'Keys', useSQLite: true } },
    outboundService: async (request) => {
      sent.push({ url: request.url, headers: Object.fromEntries(request.headers), body: Buffer.from(await request.arrayBuffer()) });
      return new Response(null, { status });
    },
  });
  await mf.ready;
});
afterAll(() => mf.dispose());

const call = (method: string, body: unknown, origin = APP) =>
  mf.dispatchFetch('http://server/reminders', { method, headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const to = (name: string) => sent.filter((s) => s.url.endsWith(`/${name}`));

it('sends a message the phone can read, signed with the key it was given', async () => {
  const { publicKey } = (await (await mf.dispatchFetch('http://server/key')).json()) as { publicKey: string };
  expect((await call('PUT', { subscription: subscription('a'), times: [Date.now() + 700, Date.now() + 1500] })).status).toBe(200);
  await wait(2500);
  expect(to('a')).toHaveLength(2);
  const { headers, body } = to('a')[0];
  expect(ece.decrypt(body, { version: 'aes128gcm', privateKey: phone, authSecret: auth }).toString()).toBe('reminder');

  const [, token, key] = headers.authorization.match(/^vapid t=(.+), k=(.+)$/)!;
  expect(key).toBe(publicKey);
  const [head, claims, signature] = token.split('.');
  const raw = Buffer.from(publicKey, 'base64url');
  const jwk = { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') };
  expect(verify('sha256', Buffer.from(`${head}.${claims}`), { key: createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))).toBe(true);
  expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toMatchObject({ aud: 'https://web.push.apple.com', sub: `${APP}/photo-compare/` });
});

it('replaces the old times, and stops when asked', async () => {
  await call('PUT', { subscription: subscription('b'), times: [Date.now() + 600] });
  await call('PUT', { subscription: subscription('b'), times: [Date.now() + 60_000] });
  await call('PUT', { subscription: subscription('c'), times: [Date.now() + 600] });
  await call('DELETE', { subscription: subscription('c') });
  await wait(1300);
  expect(to('b')).toHaveLength(0);
  expect(to('c')).toHaveLength(0);
});

it('forgets a phone that removed the app, and tries again after an error', async () => {
  status = 410;
  await call('PUT', { subscription: subscription('gone'), times: [Date.now() + 300, Date.now() + 900] });
  await wait(1700);
  expect(to('gone')).toHaveLength(1);
  status = 500;
  await call('PUT', { subscription: subscription('later'), times: [Date.now() + 300] });
  await wait(900);
  status = 201;
  await wait(4000);
  expect(to('later').length).toBeGreaterThan(1);
}, 15_000);

it('refuses other websites, other addresses and wrong data', async () => {
  const times = [Date.now() + 60_000];
  expect((await call('PUT', { subscription: subscription('x'), times }, 'https://example.com')).status).toBe(403);
  expect((await call('PUT', { subscription: subscription('x', 'example.com'), times })).status).toBe(400);
  expect((await call('PUT', { subscription: subscription('x', 'web.push.apple.com.example.com'), times })).status).toBe(400);
  expect((await call('PUT', { subscription: subscription('x'), times: ['soon'] })).status).toBe(400);
  expect((await call('PUT', null)).status).toBe(400);
});
