import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { CachedUserSession } from '../types';
import { KDF_ITERATIONS, randomBytes } from './crypto';
import { db } from './firebase';

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,40}$/;
const PIN6_REGEX = /^\d{6}$/;

interface StoredCredentialAccount {
  usernameHash: string;
  passwordSalt: string;
  passwordVerifier: string;
  kdfIterations: number;
  hasPin6: boolean;
  pin6Salt?: string;
  pin6Verifier?: string;
}

interface StoredPin6Meta {
  ownerId: string;
  pin6Salt: string;
  pin6Verifier: string;
  kdfIterations: number;
}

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

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

async function computePbkdf2Verifier(
  secret: string,
  saltBase64: string,
  iterations: number = KDF_ITERATIONS
): Promise<string> {
  const encoded = new TextEncoder().encode(secret);
  const keyMaterial = await crypto.subtle.importKey('raw', encoded, 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: base64ToBytes(saltBase64),
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

function accountCacheKey(usernameHash: string): string {
  return `isecrets_cred_acc_${usernameHash}`;
}

function pin6CacheKey(uid: string): string {
  return `isecrets_pin6_${uid}`;
}

function saveLocalAccount(account: StoredCredentialAccount): void {
  try {
    localStorage.setItem(accountCacheKey(account.usernameHash), JSON.stringify(account));
  } catch {
    // ignore
  }
}

function loadLocalAccount(usernameHash: string): StoredCredentialAccount | null {
  try {
    const raw = localStorage.getItem(accountCacheKey(usernameHash));
    if (!raw) return null;
    return JSON.parse(raw) as StoredCredentialAccount;
  } catch {
    return null;
  }
}

function saveLocalPin6(meta: StoredPin6Meta): void {
  try {
    localStorage.setItem(pin6CacheKey(meta.ownerId), JSON.stringify(meta));
  } catch {
    // ignore
  }
}

function loadLocalPin6(uid: string): StoredPin6Meta | null {
  try {
    const raw = localStorage.getItem(pin6CacheKey(uid));
    if (!raw) return null;
    return JSON.parse(raw) as StoredPin6Meta;
  } catch {
    return null;
  }
}

async function fetchAccount(usernameHash: string): Promise<StoredCredentialAccount | null> {
  const local = loadLocalAccount(usernameHash);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return local;
  }
  try {
    const snap = await getDoc(doc(db, 'credentialAccounts', usernameHash));
    if (!snap.exists()) return local;
    const data = snap.data();
    const account: StoredCredentialAccount = {
      usernameHash: String(data.usernameHash),
      passwordSalt: String(data.passwordSalt),
      passwordVerifier: String(data.passwordVerifier),
      kdfIterations: Number(data.kdfIterations),
      hasPin6: Boolean(data.hasPin6),
      ...(data.hasPin6
        ? {
            pin6Salt: String(data.pin6Salt),
            pin6Verifier: String(data.pin6Verifier),
          }
        : {}),
    };
    saveLocalAccount(account);
    return account;
  } catch {
    return local;
  }
}

export async function checkCredentialUsername(username: string): Promise<{
  matched: boolean;
  requiresPin6: boolean;
}> {
  const clean = username.trim();
  if (!USERNAME_REGEX.test(clean)) {
    return { matched: false, requiresPin6: false };
  }
  const usernameHash = await sha256Hex(`isecrets:user:${clean.toLowerCase()}`);
  const account = await fetchAccount(usernameHash);
  if (!account) {
    return { matched: false, requiresPin6: false };
  }
  return { matched: true, requiresPin6: account.hasPin6 };
}

export async function registerCredentialAccount(params: {
  username: string;
  password: string;
  pin6?: string;
}): Promise<{ ok: true; session: CachedUserSession } | { ok: false; error: string }> {
  const clean = params.username.trim();
  const password = params.password;
  const pin6 = (params.pin6 || '').trim();

  if (!USERNAME_REGEX.test(clean)) {
    return { ok: false, error: 'Nom d’utilisateur invalide (3 à 40 caractères).' };
  }
  if (password.length < 4 || password.length > 128) {
    return { ok: false, error: 'Mot de passe invalide (4 caractères minimum).' };
  }
  if (pin6 && !PIN6_REGEX.test(pin6)) {
    return { ok: false, error: 'Le code de sécurité doit contenir 6 chiffres.' };
  }

  const usernameHash = await sha256Hex(`isecrets:user:${clean.toLowerCase()}`);
  const existing = await fetchAccount(usernameHash);
  if (existing) {
    return { ok: false, error: 'Ce nom d’utilisateur existe déjà.' };
  }

  const passwordSalt = bytesToBase64(randomBytes(16));
  const passwordVerifier = await computePbkdf2Verifier(
    `isecrets:pw:${usernameHash}:${password}`,
    passwordSalt,
    KDF_ITERATIONS
  );

  const hasPin6 = Boolean(pin6);
  let pin6Salt: string | undefined;
  let pin6Verifier: string | undefined;
  if (hasPin6) {
    pin6Salt = bytesToBase64(randomBytes(16));
    pin6Verifier = await computePbkdf2Verifier(
      `isecrets:pin6:${usernameHash}:${pin6}`,
      pin6Salt,
      KDF_ITERATIONS
    );
  }

  const account: StoredCredentialAccount = {
    usernameHash,
    passwordSalt,
    passwordVerifier,
    kdfIterations: KDF_ITERATIONS,
    hasPin6,
    ...(hasPin6 && pin6Salt && pin6Verifier ? { pin6Salt, pin6Verifier } : {}),
  };

  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      await setDoc(doc(db, 'credentialAccounts', usernameHash), {
        usernameHash,
        passwordSalt,
        passwordVerifier,
        kdfIterations: KDF_ITERATIONS,
        hasPin6,
        ...(hasPin6 && pin6Salt && pin6Verifier ? { pin6Salt, pin6Verifier } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      return { ok: false, error: 'Impossible de créer le compte pour le moment.' };
    }
  }

  saveLocalAccount(account);

  // Derive unguessable 256-bit vault capability ID from usernameHash + passwordVerifier
  const vaultId = await sha256Hex(`isecrets:vault:${usernameHash}:${passwordVerifier}`);

  return {
    ok: true,
    session: {
      uid: vaultId,
      email: clean,
      displayName: clean,
      provider: 'credentials',
      usernameHash,
      hasPin6,
    },
  };
}

export async function loginCredentialAccount(params: {
  username: string;
  password: string;
  pin6?: string;
}): Promise<
  | { ok: true; session: CachedUserSession }
  | { ok: false; requiresPin6?: boolean; error: string }
> {
  const clean = params.username.trim();
  const password = params.password;
  const pin6 = (params.pin6 || '').trim();

  if (!USERNAME_REGEX.test(clean) || !password) {
    return { ok: false, error: 'Identifiants invalides.' };
  }

  const usernameHash = await sha256Hex(`isecrets:user:${clean.toLowerCase()}`);
  const account = await fetchAccount(usernameHash);
  if (!account) {
    return { ok: false, error: 'Nom d’utilisateur ou mot de passe incorrect.' };
  }

  const computedPw = await computePbkdf2Verifier(
    `isecrets:pw:${usernameHash}:${password}`,
    account.passwordSalt,
    account.kdfIterations
  );
  if (!constantTimeEqual(computedPw, account.passwordVerifier)) {
    return { ok: false, error: 'Nom d’utilisateur ou mot de passe incorrect.' };
  }

  if (account.hasPin6) {
    if (!PIN6_REGEX.test(pin6)) {
      return { ok: false, requiresPin6: true, error: 'Code à 6 chiffres requis.' };
    }
    if (!account.pin6Salt || !account.pin6Verifier) {
      return { ok: false, requiresPin6: true, error: 'Code à 6 chiffres indisponible.' };
    }
    const computedPin = await computePbkdf2Verifier(
      `isecrets:pin6:${usernameHash}:${pin6}`,
      account.pin6Salt,
      account.kdfIterations
    );
    if (!constantTimeEqual(computedPin, account.pin6Verifier)) {
      return { ok: false, requiresPin6: true, error: 'Code à 6 chiffres incorrect.' };
    }
  }

  const vaultId = await sha256Hex(`isecrets:vault:${usernameHash}:${account.passwordVerifier}`);

  return {
    ok: true,
    session: {
      uid: vaultId,
      email: clean,
      displayName: clean,
      provider: 'credentials',
      usernameHash,
      hasPin6: account.hasPin6,
    },
  };
}

export async function fetchSessionHasPin6(session: CachedUserSession): Promise<boolean> {
  if (session.provider === 'credentials' && session.usernameHash) {
    const account = await fetchAccount(session.usernameHash);
    return Boolean(account?.hasPin6);
  }

  const local = loadLocalPin6(session.uid);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return Boolean(local);
  }
  try {
    const snap = await getDoc(doc(db, 'users', session.uid, 'vault', 'pin6'));
    if (!snap.exists()) return Boolean(local);
    const data = snap.data();
    saveLocalPin6({
      ownerId: String(data.ownerId),
      pin6Salt: String(data.pin6Salt),
      pin6Verifier: String(data.pin6Verifier),
      kdfIterations: Number(data.kdfIterations),
    });
    return true;
  } catch {
    return Boolean(local);
  }
}

export async function saveSessionPin6(
  session: CachedUserSession,
  pin6: string
): Promise<boolean> {
  const clean = pin6.trim();
  if (!PIN6_REGEX.test(clean)) return false;

  if (session.provider === 'credentials' && session.usernameHash) {
    const account = await fetchAccount(session.usernameHash);
    if (!account) return false;
    const pin6Salt = bytesToBase64(randomBytes(16));
    const pin6Verifier = await computePbkdf2Verifier(
      `isecrets:pin6:${session.usernameHash}:${clean}`,
      pin6Salt,
      account.kdfIterations
    );

    if (typeof navigator === 'undefined' || navigator.onLine) {
      await updateDoc(doc(db, 'credentialAccounts', session.usernameHash), {
        hasPin6: true,
        pin6Salt,
        pin6Verifier,
        updatedAt: serverTimestamp(),
      });
    }
    saveLocalAccount({
      ...account,
      hasPin6: true,
      pin6Salt,
      pin6Verifier,
    });
    return true;
  }

  const pin6Salt = bytesToBase64(randomBytes(16));
  const pin6Verifier = await computePbkdf2Verifier(
    `isecrets:pin6:${session.uid}:${clean}`,
    pin6Salt,
    KDF_ITERATIONS
  );

  if (typeof navigator === 'undefined' || navigator.onLine) {
    await setDoc(doc(db, 'users', session.uid, 'vault', 'pin6'), {
      ownerId: session.uid,
      pin6Salt,
      pin6Verifier,
      kdfIterations: KDF_ITERATIONS,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  saveLocalPin6({
    ownerId: session.uid,
    pin6Salt,
    pin6Verifier,
    kdfIterations: KDF_ITERATIONS,
  });
  return true;
}

export async function verifySessionPin6(
  session: CachedUserSession,
  pin6: string
): Promise<boolean> {
  const clean = pin6.trim();
  if (!PIN6_REGEX.test(clean)) return false;

  if (session.provider === 'credentials' && session.usernameHash) {
    const account = await fetchAccount(session.usernameHash);
    if (!account?.hasPin6 || !account.pin6Salt || !account.pin6Verifier) return false;
    const computed = await computePbkdf2Verifier(
      `isecrets:pin6:${session.usernameHash}:${clean}`,
      account.pin6Salt,
      account.kdfIterations
    );
    return constantTimeEqual(computed, account.pin6Verifier);
  }

  let meta = loadLocalPin6(session.uid);
  if (!meta && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const snap = await getDoc(doc(db, 'users', session.uid, 'vault', 'pin6'));
      if (snap.exists()) {
        const data = snap.data();
        meta = {
          ownerId: String(data.ownerId),
          pin6Salt: String(data.pin6Salt),
          pin6Verifier: String(data.pin6Verifier),
          kdfIterations: Number(data.kdfIterations),
        };
        saveLocalPin6(meta);
      }
    } catch {
      return false;
    }
  }
  if (!meta) return false;
  const computed = await computePbkdf2Verifier(
    `isecrets:pin6:${session.uid}:${clean}`,
    meta.pin6Salt,
    meta.kdfIterations
  );
  return constantTimeEqual(computed, meta.pin6Verifier);
}
