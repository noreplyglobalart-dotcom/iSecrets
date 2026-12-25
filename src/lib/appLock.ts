import { randomBytes, unwrapKeyWithLocalDeviceKey, wrapKeyWithLocalDeviceKey } from './crypto';

interface BiometricRecord {
  credentialId: string;
  wrappedKey: string;
  iv: string;
  localKek: string;
}

function biometricStorageKey(uid: string): string {
  return `isecrets_bio_${uid}`;
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function isPlatformBiometricsAvailable(): Promise<boolean> {
  try {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function'
    ) {
      return false;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function hasBiometricEnrollment(uid: string): boolean {
  try {
    return Boolean(localStorage.getItem(biometricStorageKey(uid)));
  } catch {
    return false;
  }
}

export async function enrollDeviceBiometrics(
  uid: string,
  userEmail: string,
  dek: CryptoKey
): Promise<boolean> {
  try {
    const available = await isPlatformBiometricsAvailable();
    if (!available) return false;

    const challenge = randomBytes(32);
    const userIdBytes = new TextEncoder().encode(uid.slice(0, 64));

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'iSecrets',
        },
        user: {
          id: userIdBytes,
          name: userEmail || uid,
          displayName: 'iSecrets',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) return false;

    const wrapped = await wrapKeyWithLocalDeviceKey(dek);
    const record: BiometricRecord = {
      credentialId: bufferToBase64Url(credential.rawId),
      wrappedKey: wrapped.wrappedKey,
      iv: wrapped.iv,
      localKek: wrapped.localKek,
    };

    localStorage.setItem(biometricStorageKey(uid), JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export async function unlockWithDeviceBiometrics(uid: string): Promise<CryptoKey | null> {
  try {
    const raw = localStorage.getItem(biometricStorageKey(uid));
    if (!raw) return null;

    const record = JSON.parse(raw) as BiometricRecord;
    const challenge = randomBytes(32);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToBytes(record.credentialId),
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });

    if (!assertion) return null;

    return await unwrapKeyWithLocalDeviceKey(record.wrappedKey, record.iv, record.localKek);
  } catch {
    return null;
  }
}

export function clearDeviceBiometrics(uid: string): void {
  try {
    localStorage.removeItem(biometricStorageKey(uid));
  } catch {
    // ignore storage errors
  }
}
