import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type {
  CachedUserSession,
  DecryptedSecret,
  EncryptedSecretRecord,
  SecretPayload,
  VaultMetaEnvelope,
} from '../types';
import {
  decryptSecretPayload,
  encryptSecretPayload,
  generateSecretId,
  KEY_VERSION,
} from './crypto';
import { db, handleFirestoreError, OperationType } from './firebase';

const LAST_SESSION_KEY = 'isecrets_last_session';

function metaCacheKey(uid: string): string {
  return `isecrets_vault_meta_${uid}`;
}

function secretsCacheKey(uid: string): string {
  return `isecrets_secrets_${uid}`;
}

function vaultMetaDocRef(uid: string, provider: 'google' | 'credentials') {
  if (provider === 'credentials') {
    return doc(db, 'credentialVaults', uid, 'meta', 'meta');
  }
  return doc(db, 'users', uid, 'vault', 'meta');
}

function vaultMetaPath(uid: string, provider: 'google' | 'credentials'): string {
  if (provider === 'credentials') {
    return `credentialVaults/${uid}/meta/meta`;
  }
  return `users/${uid}/vault/meta`;
}

function secretsCollectionRef(uid: string, provider: 'google' | 'credentials') {
  if (provider === 'credentials') {
    return collection(db, 'credentialVaults', uid, 'secrets');
  }
  return collection(db, 'users', uid, 'secrets');
}

function secretDocRef(uid: string, secretId: string, provider: 'google' | 'credentials') {
  if (provider === 'credentials') {
    return doc(db, 'credentialVaults', uid, 'secrets', secretId);
  }
  return doc(db, 'users', uid, 'secrets', secretId);
}

function secretColPath(uid: string, provider: 'google' | 'credentials'): string {
  if (provider === 'credentials') {
    return `credentialVaults/${uid}/secrets`;
  }
  return `users/${uid}/secrets`;
}

function timestampToMs(value: unknown, fallback: number): number {
  if (value && typeof value === 'object' && 'toMillis' in value) {
    return (value as Timestamp).toMillis();
  }
  if (typeof value === 'number') return value;
  return fallback;
}

export function saveLastSession(session: CachedUserSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(LAST_SESSION_KEY);
    } else {
      localStorage.setItem(LAST_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export function loadLastSession(): CachedUserSession | null {
  try {
    const raw = localStorage.getItem(LAST_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedUserSession;
    return {
      ...parsed,
      provider: parsed.provider ?? 'google',
    };
  } catch {
    return null;
  }
}

export function saveLocalVaultMeta(uid: string, meta: VaultMetaEnvelope): void {
  try {
    localStorage.setItem(metaCacheKey(uid), JSON.stringify(meta));
  } catch {
    // ignore
  }
}

export function loadLocalVaultMeta(uid: string): VaultMetaEnvelope | null {
  try {
    const raw = localStorage.getItem(metaCacheKey(uid));
    if (!raw) return null;
    return JSON.parse(raw) as VaultMetaEnvelope;
  } catch {
    return null;
  }
}

export function saveLocalEncryptedSecrets(uid: string, records: EncryptedSecretRecord[]): void {
  try {
    localStorage.setItem(secretsCacheKey(uid), JSON.stringify(records));
  } catch {
    // ignore
  }
}

export function loadLocalEncryptedSecrets(uid: string): EncryptedSecretRecord[] {
  try {
    const raw = localStorage.getItem(secretsCacheKey(uid));
    if (!raw) return [];
    return JSON.parse(raw) as EncryptedSecretRecord[];
  } catch {
    return [];
  }
}

export async function fetchVaultMeta(
  uid: string,
  provider: 'google' | 'credentials' = 'google'
): Promise<VaultMetaEnvelope | null> {
  const local = loadLocalVaultMeta(uid);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return local;
  }

  const path = vaultMetaPath(uid, provider);
  try {
    const snap = await getDoc(vaultMetaDocRef(uid, provider));
    if (!snap.exists()) {
      return local;
    }
    const data = snap.data();
    const meta: VaultMetaEnvelope = {
      ownerId: String(data.ownerId),
      kdfSalt: String(data.kdfSalt),
      kdfIterations: Number(data.kdfIterations),
      wrappedDek: String(data.wrappedDek),
      wrappedDekIv: String(data.wrappedDekIv),
      keyVersion: Number(data.keyVersion),
      createdAtMs: timestampToMs(data.createdAt, Date.now()),
      updatedAtMs: timestampToMs(data.updatedAt, Date.now()),
    };
    saveLocalVaultMeta(uid, meta);
    return meta;
  } catch (error) {
    if (local) return local;
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function persistVaultMeta(
  uid: string,
  meta: VaultMetaEnvelope,
  provider: 'google' | 'credentials' = 'google'
): Promise<void> {
  saveLocalVaultMeta(uid, meta);
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const path = vaultMetaPath(uid, provider);
  try {
    await setDoc(vaultMetaDocRef(uid, provider), {
      ownerId: uid,
      kdfSalt: meta.kdfSalt,
      kdfIterations: meta.kdfIterations,
      wrappedDek: meta.wrappedDek,
      wrappedDekIv: meta.wrappedDekIv,
      keyVersion: meta.keyVersion,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('offline')) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAndLoadEncryptedSecrets(
  uid: string,
  provider: 'google' | 'credentials' = 'google'
): Promise<EncryptedSecretRecord[]> {
  const localRecords = loadLocalEncryptedSecrets(uid);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return localRecords.filter((r) => !r.deleted);
  }

  for (const record of localRecords) {
    if (!record.pendingSync) continue;
    const ref = secretDocRef(uid, record.id, provider);
    try {
      if (record.deleted) {
        await deleteDoc(ref);
      } else {
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, {
            ciphertext: record.ciphertext,
            iv: record.iv,
            keyVersion: record.keyVersion,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: uid,
            ciphertext: record.ciphertext,
            iv: record.iv,
            keyVersion: record.keyVersion,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch {
      // Leave pending for next sync attempt
    }
  }

  const colPath = secretColPath(uid, provider);
  try {
    const q = query(
      secretsCollectionRef(uid, provider),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    const remoteRecords: EncryptedSecretRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId),
        ciphertext: String(data.ciphertext),
        iv: String(data.iv),
        keyVersion: Number(data.keyVersion),
        createdAtMs: timestampToMs(data.createdAt, Date.now()),
        updatedAtMs: timestampToMs(data.updatedAt, Date.now()),
      };
    });

    const pendingUnsynced = localRecords.filter(
      (l) => l.pendingSync && !l.deleted && !remoteRecords.some((r) => r.id === l.id)
    );
    const merged = [...remoteRecords, ...pendingUnsynced].sort(
      (a, b) => b.updatedAtMs - a.updatedAtMs
    );
    saveLocalEncryptedSecrets(uid, merged);
    return merged;
  } catch (error) {
    if (localRecords.length > 0) {
      return localRecords.filter((r) => !r.deleted);
    }
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function decryptRecords(
  dek: CryptoKey,
  records: EncryptedSecretRecord[]
): Promise<DecryptedSecret[]> {
  const results: DecryptedSecret[] = [];
  for (const record of records) {
    if (record.deleted) continue;
    try {
      const payload = await decryptSecretPayload(dek, record.ciphertext, record.iv);
      results.push({
        id: record.id,
        ...payload,
        createdAtMs: record.createdAtMs,
        updatedAtMs: record.updatedAtMs,
        pendingSync: record.pendingSync,
      });
    } catch {
      // Skip records unreadable with current key version
    }
  }
  return results.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function saveEncryptedSecret(
  uid: string,
  dek: CryptoKey,
  payload: SecretPayload,
  existingId?: string,
  provider: 'google' | 'credentials' = 'google'
): Promise<DecryptedSecret> {
  const id = existingId || generateSecretId();
  const isUpdate = Boolean(existingId);
  const now = Date.now();
  const encrypted = await encryptSecretPayload(dek, payload);

  const localList = loadLocalEncryptedSecrets(uid);
  const existingLocal = localList.find((r) => r.id === id);

  const newRecord: EncryptedSecretRecord = {
    id,
    ownerId: uid,
    ciphertext: encrypted.ciphertext,
    iv: encrypted.iv,
    keyVersion: KEY_VERSION,
    createdAtMs: existingLocal ? existingLocal.createdAtMs : now,
    updatedAtMs: now,
    pendingSync: true,
  };

  const nextLocal = [newRecord, ...localList.filter((r) => r.id !== id)];
  saveLocalEncryptedSecrets(uid, nextLocal);

  if (typeof navigator === 'undefined' || navigator.onLine) {
    const path = `${secretColPath(uid, provider)}/${id}`;
    const ref = secretDocRef(uid, id, provider);
    try {
      if (isUpdate) {
        await updateDoc(ref, {
          ciphertext: newRecord.ciphertext,
          iv: newRecord.iv,
          keyVersion: newRecord.keyVersion,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: uid,
          ciphertext: newRecord.ciphertext,
          iv: newRecord.iv,
          keyVersion: newRecord.keyVersion,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      saveLocalEncryptedSecrets(
        uid,
        nextLocal.map((r) => (r.id === id ? { ...r, pendingSync: false } : r))
      );
      newRecord.pendingSync = false;
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('offline')) {
        // Queued locally for sync
      } else {
        handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    }
  }

  return {
    id,
    ...payload,
    createdAtMs: newRecord.createdAtMs,
    updatedAtMs: newRecord.updatedAtMs,
    pendingSync: newRecord.pendingSync,
  };
}

export async function removeEncryptedSecret(
  uid: string,
  id: string,
  provider: 'google' | 'credentials' = 'google'
): Promise<void> {
  const localList = loadLocalEncryptedSecrets(uid);
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!online) {
    const updated = localList.map((r) =>
      r.id === id ? { ...r, deleted: true, pendingSync: true } : r
    );
    saveLocalEncryptedSecrets(uid, updated);
    return;
  }

  saveLocalEncryptedSecrets(
    uid,
    localList.filter((r) => r.id !== id)
  );

  const path = `${secretColPath(uid, provider)}/${id}`;
  try {
    await deleteDoc(secretDocRef(uid, id, provider));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('offline')) {
      saveLocalEncryptedSecrets(
        uid,
        localList.map((r) => (r.id === id ? { ...r, deleted: true, pendingSync: true } : r))
      );
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function clearLocalSessionOnly(): void {
  saveLastSession(null);
}
