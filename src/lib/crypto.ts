import type { SecretPayload, VaultMetaEnvelope } from '../types';

export const KDF_ITERATIONS = 210_000;
export const KEY_VERSION = 1;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(length);
  const arr = new Uint8Array(buffer);
  crypto.getRandomValues(arr);
  return arr;
}

export function generateSecretId(): string {
  const raw = randomBytes(12);
  let id = 'sec_';
  for (let i = 0; i < raw.length; i += 1) {
    id += raw[i].toString(16).padStart(2, '0');
  }
  return id;
}

export async function generateVaultKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
}

export async function exportRawKey(key: CryptoKey): Promise<Uint8Array<ArrayBuffer>> {
  const exported = await crypto.subtle.exportKey('raw', key);
  return new Uint8Array(exported);
}

export async function importRawKey(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, true, [
    'encrypt',
    'decrypt',
  ]);
}

export async function derivePinKek(
  pin: string,
  uid: string,
  saltBase64: string,
  iterations: number = KDF_ITERATIONS
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(`isecrets:v1:${uid}:${pin}`),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: base64ToBytes(saltBase64),
      iterations,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function createVaultMetaEnvelope(
  uid: string,
  pin: string,
  dek: CryptoKey
): Promise<VaultMetaEnvelope> {
  const saltBytes = randomBytes(16);
  const kdfSalt = bytesToBase64(saltBytes);
  const kek = await derivePinKek(pin, uid, kdfSalt, KDF_ITERATIONS);
  const rawDek = await exportRawKey(dek);
  const iv = randomBytes(12);
  const wrappedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    kek,
    rawDek
  );
  const now = Date.now();

  return {
    ownerId: uid,
    kdfSalt,
    kdfIterations: KDF_ITERATIONS,
    wrappedDek: bytesToBase64(new Uint8Array(wrappedBuffer)),
    wrappedDekIv: bytesToBase64(iv),
    keyVersion: KEY_VERSION,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function unwrapVaultKey(
  uid: string,
  pin: string,
  meta: VaultMetaEnvelope
): Promise<CryptoKey> {
  const kek = await derivePinKek(pin, uid, meta.kdfSalt, meta.kdfIterations);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(meta.wrappedDekIv) },
    kek,
    base64ToBytes(meta.wrappedDek)
  );
  return importRawKey(new Uint8Array(decrypted));
}

export async function encryptSecretPayload(
  dek: CryptoKey,
  payload: SecretPayload
): Promise<{ ciphertext: string; iv: string; keyVersion: number }> {
  const encoder = new TextEncoder();
  const iv = randomBytes(12);
  const plaintext = encoder.encode(JSON.stringify(payload));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    dek,
    plaintext
  );
  return {
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
    keyVersion: KEY_VERSION,
  };
}

export async function decryptSecretPayload(
  dek: CryptoKey,
  ciphertext: string,
  iv: string
): Promise<SecretPayload> {
  const decoder = new TextDecoder();
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(iv) },
    dek,
    base64ToBytes(ciphertext)
  );
  return JSON.parse(decoder.decode(decrypted)) as SecretPayload;
}

export async function wrapKeyWithLocalDeviceKey(
  dek: CryptoKey
): Promise<{ wrappedKey: string; iv: string; localKek: string }> {
  const localKekRaw = randomBytes(32);
  const localKek = await importRawKey(localKekRaw);
  const rawDek = await exportRawKey(dek);
  const iv = randomBytes(12);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    localKek,
    rawDek
  );
  return {
    wrappedKey: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
    localKek: bytesToBase64(localKekRaw),
  };
}

export async function unwrapKeyWithLocalDeviceKey(
  wrappedKey: string,
  iv: string,
  localKekBase64: string
): Promise<CryptoKey> {
  const localKek = await importRawKey(base64ToBytes(localKekBase64));
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(iv) },
    localKek,
    base64ToBytes(wrappedKey)
  );
  return importRawKey(new Uint8Array(decrypted));
}
