import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Lock, LogOut, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LockScreen } from './components/LockScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SecretCard } from './components/SecretCard';
import { SecretSheet } from './components/SecretSheet';
import { SplashScreen } from './components/SplashScreen';
import { resolveActiveRoute } from './config/domains';
import {
  clearDeviceBiometrics,
  enrollDeviceBiometrics,
  hasBiometricEnrollment,
  isPlatformBiometricsAvailable,
  unlockWithDeviceBiometrics,
} from './lib/appLock';
import { createVaultMetaEnvelope, generateVaultKey, unwrapVaultKey } from './lib/crypto';
import { auth, googleProvider } from './lib/firebase';
import {
  clearLocalSessionOnly,
  decryptRecords,
  fetchVaultMeta,
  loadLastSession,
  persistVaultMeta,
  removeEncryptedSecret,
  saveEncryptedSecret,
  saveLastSession,
  syncAndLoadEncryptedSecrets,
} from './lib/vaultStorage';
import type {
  CachedUserSession,
  DecryptedSecret,
  SecretPayload,
  VaultMetaEnvelope,
} from './types';

type SheetState =
  | { open: false }
  | { open: true; mode: 'create' }
  | { open: true; mode: 'view' | 'edit'; secret: DecryptedSecret };

function ISecretsApp() {
  const [showSplash, setShowSplash] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<CachedUserSession | null>(() => loadLastSession());
  const [authError, setAuthError] = useState<string | null>(null);

  const [vaultMeta, setVaultMeta] = useState<VaultMetaEnvelope | null>(null);
  const [metaLoaded, setMetaLoaded] = useState(false);
  const [dek, setDek] = useState<CryptoKey | null>(null);
  const [offerBiometrics, setOfferBiometrics] = useState(false);

  const [biometricsAvailable, setBiometricsAvailable] = useState(false);
  const [biometricsEnrolled, setBiometricsEnrolled] = useState(false);

  const [secrets, setSecrets] = useState<DecryptedSecret[]>([]);
  const [sheet, setSheet] = useState<SheetState>({ open: false });

  const hiddenAtRef = useRef<number | null>(null);

  // Resolve active domain route (iSecrets.istudy.online / iSecrets.ai.studio)
  useEffect(() => {
    const active = resolveActiveRoute();
    document.documentElement.dataset.route = active.id;
  }, []);

  // Check native WebAuthn platform authenticator capability
  useEffect(() => {
    void isPlatformBiometricsAvailable().then(setBiometricsAvailable);
  }, []);

  // Subscribe to Firebase Auth state with seamless offline cached session support
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const next: CachedUserSession = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || '',
        };
        saveLastSession(next);
        setSession(next);
        setAuthError(null);
      } else if (navigator.onLine) {
        clearLocalSessionOnly();
        setSession(null);
        setDek(null);
        setVaultMeta(null);
        setSecrets([]);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load vault metadata once user session is known
  useEffect(() => {
    if (!session) {
      setMetaLoaded(false);
      setVaultMeta(null);
      setBiometricsEnrolled(false);
      return;
    }

    let cancelled = false;
    setBiometricsEnrolled(hasBiometricEnrollment(session.uid));

    void fetchVaultMeta(session.uid)
      .then((meta) => {
        if (!cancelled) {
          setVaultMeta(meta);
          setMetaLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMetaLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const loadSecrets = useCallback(async (uid: string, activeKey: CryptoKey) => {
    const records = await syncAndLoadEncryptedSecrets(uid);
    const decrypted = await decryptRecords(activeKey, records);
    setSecrets(decrypted);
  }, []);

  // Load encrypted secrets once unlocked
  useEffect(() => {
    if (!session || !dek || offerBiometrics) return;
    void loadSecrets(session.uid, dek);
  }, [dek, loadSecrets, offerBiometrics, session]);

  // Re-sync silently when connectivity returns
  useEffect(() => {
    if (!session || !dek) return;
    const handleOnline = () => {
      void loadSecrets(session.uid, dek);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [dek, loadSecrets, session]);

  // Auto-lock after 2 minutes in background
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current && Date.now() - hiddenAtRef.current > 120_000) {
        setDek(null);
        setSheet({ open: false });
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') return;
      if (code === 'auth/network-request-failed') {
        setAuthError('Connexion impossible hors-ligne.');
      } else {
        setAuthError('Échec de la connexion Google.');
      }
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    if (session) {
      clearDeviceBiometrics(session.uid);
    }
    clearLocalSessionOnly();
    setDek(null);
    setSecrets([]);
    setVaultMeta(null);
    setSheet({ open: false });
    setSession(null);
    try {
      await signOut(auth);
    } catch {
      // ignore offline signOut
    }
  }, [session]);

  const handleSetupPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!session) return false;
      const newDek = await generateVaultKey();
      const meta = await createVaultMetaEnvelope(session.uid, pin, newDek);
      await persistVaultMeta(session.uid, meta);
      setVaultMeta(meta);
      setDek(newDek);
      if (biometricsAvailable) {
        setOfferBiometrics(true);
      }
      return true;
    },
    [biometricsAvailable, session]
  );

  const handleUnlockWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!session || !vaultMeta) return false;
      try {
        const unwrapped = await unwrapVaultKey(session.uid, pin, vaultMeta);
        setDek(unwrapped);
        return true;
      } catch {
        return false;
      }
    },
    [session, vaultMeta]
  );

  const handleUnlockWithBiometrics = useCallback(async (): Promise<boolean> => {
    if (!session) return false;
    const unwrapped = await unlockWithDeviceBiometrics(session.uid);
    if (!unwrapped) return false;
    setDek(unwrapped);
    return true;
  }, [session]);

  const handleEnrollBiometrics = useCallback(async (): Promise<boolean> => {
    if (!session || !dek) {
      setOfferBiometrics(false);
      return false;
    }
    const ok = await enrollDeviceBiometrics(session.uid, session.email, dek);
    setBiometricsEnrolled(ok);
    setOfferBiometrics(false);
    return ok;
  }, [dek, session]);

  const handleSaveSecret = useCallback(
    async (payload: SecretPayload, existingId?: string) => {
      if (!session || !dek) return;
      const saved = await saveEncryptedSecret(session.uid, dek, payload, existingId);
      setSecrets((prev) =>
        [saved, ...prev.filter((item) => item.id !== saved.id)].sort(
          (a, b) => b.updatedAtMs - a.updatedAtMs
        )
      );
    },
    [dek, session]
  );

  const handleDeleteSecret = useCallback(
    async (id: string) => {
      if (!session) return;
      await removeEncryptedSecret(session.uid, id);
      setSecrets((prev) => prev.filter((item) => item.id !== id));
    },
    [session]
  );

  const handleLock = useCallback(() => {
    setSheet({ open: false });
    setDek(null);
  }, []);

  if (showSplash) {
    return <SplashScreen onDone={() => setShowSplash(false)} />;
  }

  if (!authReady && !session) {
    return <div className="min-h-dvh bg-[var(--bg-canvas)]" />;
  }

  if (!session) {
    return <AuthView onSignIn={handleSignIn} error={authError} />;
  }

  if (!metaLoaded) {
    return <div className="min-h-dvh bg-[var(--bg-canvas)]" />;
  }

  if (!vaultMeta) {
    return (
      <LockScreen
        mode="setup"
        email={session.email}
        biometricsAvailable={biometricsAvailable}
        biometricsEnrolled={false}
        onUnlockWithPin={handleUnlockWithPin}
        onSetupPin={handleSetupPin}
        onUnlockWithBiometrics={handleUnlockWithBiometrics}
        onEnrollBiometrics={handleEnrollBiometrics}
        onSkipBiometrics={() => setOfferBiometrics(false)}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  if (offerBiometrics && dek) {
    return (
      <LockScreen
        mode="offer_biometrics"
        email={session.email}
        biometricsAvailable={biometricsAvailable}
        biometricsEnrolled={false}
        onUnlockWithPin={handleUnlockWithPin}
        onSetupPin={handleSetupPin}
        onUnlockWithBiometrics={handleUnlockWithBiometrics}
        onEnrollBiometrics={handleEnrollBiometrics}
        onSkipBiometrics={() => setOfferBiometrics(false)}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  if (!dek) {
    return (
      <LockScreen
        mode="unlock"
        email={session.email}
        biometricsAvailable={biometricsAvailable}
        biometricsEnrolled={biometricsEnrolled}
        onUnlockWithPin={handleUnlockWithPin}
        onSetupPin={handleSetupPin}
        onUnlockWithBiometrics={handleUnlockWithBiometrics}
        onEnrollBiometrics={handleEnrollBiometrics}
        onSkipBiometrics={() => setOfferBiometrics(false)}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  return (
    <div className="fade-in min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 pt-safe backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-5">
          <span className="text-base font-semibold tracking-tight whitespace-nowrap shrink-0">
            iSecrets
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleLock}
              aria-label="Verrouiller"
              title="Verrouiller"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <Lock className="h-4 w-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Se déconnecter"
              title="Se déconnecter"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-28 pt-6">
        {secrets.length === 0 ? (
          <div className="flex min-h-[60dvh] flex-col items-center justify-center text-center">
            <p className="text-sm text-[var(--text-muted)]">Aucun secret.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {secrets.map((secret) => (
              <SecretCard
                key={secret.id}
                secret={secret}
                onSelect={(selected) =>
                  setSheet({ open: true, mode: 'view', secret: selected })
                }
              />
            ))}
          </div>
        )}
      </main>

      <button
        type="button"
        onClick={() => setSheet({ open: true, mode: 'create' })}
        aria-label="Ajouter un secret"
        className="fixed bottom-6 right-6 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-bg)] text-[var(--accent-fg)] transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)] focus-visible:ring-offset-2"
      >
        <Plus className="h-6 w-6" strokeWidth={1.75} />
      </button>

      {sheet.open && (
        <SecretSheet
          mode={sheet.mode}
          secret={sheet.mode === 'create' ? null : sheet.secret}
          onClose={() => setSheet({ open: false })}
          onSave={handleSaveSecret}
          onDelete={handleDeleteSecret}
          onSwitchToEdit={() => {
            if (sheet.mode === 'view') {
              setSheet({ open: true, mode: 'edit', secret: sheet.secret });
            }
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ISecretsApp />
    </ErrorBoundary>
  );
}
