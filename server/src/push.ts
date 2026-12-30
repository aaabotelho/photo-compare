/** Sends one web push message (RFC 8030), encrypted (RFC 8291) and signed (RFC 8292) */

export interface Subscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
export interface VapidKeys {
  publicKey: string;
  privateKey: JsonWebKey;
}

type Bytes = Uint8Array<ArrayBuffer>;
const text = new TextEncoder();
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };

export const toBase64Url = (bytes: Bytes) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
export const fromBase64Url = (s: string): Bytes =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

const join = (...parts: Bytes[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

export async function makeKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  return {
    publicKey: toBase64Url(new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer)),
    privateKey: (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey,
  };
}

async function derive(secret: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

export async function encrypt(message: string, keys: Subscription['keys']): Promise<Bytes> {
  const theirPublic = fromBase64Url(keys.p256dh);
  const mine = (await crypto.subtle.generateKey(CURVE, true, ['deriveBits'])) as CryptoKeyPair;
  const myPublic = new Uint8Array((await crypto.subtle.exportKey('raw', mine.publicKey)) as ArrayBuffer);
  const theirKey = await crypto.subtle.importKey('raw', theirPublic, CURVE, false, []);
  // Cloudflare's types call this field $public; the real name is public
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey } as unknown as SubtleCryptoDeriveKeyAlgorithm, mine.privateKey, 256));

  const secret = await derive(shared, fromBase64Url(keys.auth), join(text.encode('WebPush: info\0') as Bytes, theirPublic, myPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(secret, salt, text.encode('Content-Encoding: aes128gcm\0') as Bytes, 16);
  const nonce = await derive(secret, salt, text.encode('Content-Encoding: nonce\0') as Bytes, 12);
  const aes = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, join(text.encode(message) as Bytes, new Uint8Array([2]))));
  // Header: salt, record size (4096), length of the key, the key
  return join(salt, new Uint8Array([0, 0, 16, 0, myPublic.length]), myPublic, body);
}

export async function authorization(endpoint: string, keys: VapidKeys, contact: string, now = Date.now()): Promise<string> {
  const part = (value: object) => toBase64Url(text.encode(JSON.stringify(value)) as Bytes);
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: contact })}`;
  const key = await crypto.subtle.importKey('jwk', keys.privateKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text.encode(unsigned));
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}

export async function sendPush(to: Subscription, message: string, keys: VapidKeys, contact: string): Promise<number> {
  const response = await fetch(to.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await authorization(to.endpoint, keys, contact),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '86400',
      Urgency: 'normal',
    },
    body: await encrypt(message, to.keys),
    redirect: 'manual',
  });
  await response.body?.cancel();
  return response.status;
}
