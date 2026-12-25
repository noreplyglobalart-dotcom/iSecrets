import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { FileText, KeyRound, Lock, LogOut, Plus, Search, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthView } from './components/AuthView';
import { AutofillWidgetModal } from './components/AutofillWidgetModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LockScreen } from './components/LockScreen';
import { NoteTransferModal } from './components/NoteTransferModal';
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
import { loginCredentialAccount, registerCredentialAccount } from './lib/customAuth';
import { auth, googleProvider } from './lib/firebase';
import { detectSecretFromText, type DetectedSecretSuggestion } from './lib/secretDetector';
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
  SecretType,
  VaultMetaEnvelope,
} from './types';

type SheetState =
  | { open: false }
  | { open: true; mode: 'create'; draft?: Partial<SecretPayload> | null }
  | { open: true; mode: 'view' | 'edit'; secret: DecryptedSecret };

type FilterTab = 'all' | SecretType;

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'Tous' },
  { id: 'password', label: 'Mots de passe' },
  { id: 'api_key', label: 'Clés API' },
  { id: 'number', label: 'Numéros' },
  { id: 'note', label: 'Notes' },
  { id: 'project', label: 'Projets' },
];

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
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [sheet, setSheet] = useState<SheetState>({ open: false });

  const [showWidgetModal, setShowWidgetModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [detectedSuggestion, setDetectedSuggestion] =
    useState<DetectedSecretSuggestion | null>(null);

  const hiddenAtRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const tapCounterRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });

  // Resolve active domain route (iSecrets.istudy.online / iSecrets.ai.studio)
  useEffect(() => {
    const active = resolveActiveRoute();
    document.documentElement.dataset.route = active.id;
  }, []);

  // Triple-click anywhere on non-interactive surfaces toggles fullscreen
  useEffect(() => {
    const toggleFullscreen = async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        // Fullscreen blocked by browser or iframe policy
      }
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.closest('button, a, input, textarea, select, label, [role="button"]')
      ) {
        return;
      }

      if (e.detail === 3) {
        tapCounterRef.current = { count: 0, lastTs: 0 };
        void toggleFullscreen();
        return;
      }

      const now = Date.now();
      if (now - tapCounterRef.current.lastTs < 480) {
        tapCounterRef.current.count += 1;
      } else {
        tapCounterRef.current.count = 1;
      }
      tapCounterRef.current.lastTs = now;

      if (tapCounterRef.current.count >= 3) {
        tapCounterRef.current = { count: 0, lastTs: 0 };
        void toggleFullscreen();
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  // Keyboard shortcut '/' focuses search bar
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || !dek) return;
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dek]);

  // Check native WebAuthn / Samsung Pass platform authenticator capability
  useEffect(() => {
    void isPlatformBiometricsAvailable().then(setBiometricsAvailable);
  }, []);

  // Subscribe to Firebase Auth state (preserves serverless credential sessions and offline cache)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const next: CachedUserSession = {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || '',
          provider: 'google',
        };
        saveLastSession(next);
        setSession(next);
        setAuthError(null);
      } else if (navigator.onLine) {
        const currentCached = loadLastSession();
        if (!currentCached || currentCached.provider === 'google') {
          clearLocalSessionOnly();
          setSession(null);
          setDek(null);
          setVaultMeta(null);
          setSecrets([]);
        }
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

    void fetchVaultMeta(session.uid, session.provider)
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

  const loadSecrets = useCallback(
    async (uid: string, activeKey: CryptoKey, provider: 'google' | 'credentials') => {
      const records = await syncAndLoadEncryptedSecrets(uid, provider);
      const decrypted = await decryptRecords(activeKey, records);
      setSecrets(decrypted);
    },
    []
  );

  // Load encrypted secrets once unlocked
  useEffect(() => {
    if (!session || !dek || offerBiometrics) return;
    void loadSecrets(session.uid, dek, session.provider);
  }, [dek, loadSecrets, offerBiometrics, session]);

  // Re-sync silently when connectivity returns
  useEffect(() => {
    if (!session || !dek) return;
    const handleOnline = () => {
      void loadSecrets(session.uid, dek, session.provider);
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

  // Detect secret pattern typed or pasted in search bar
  useEffect(() => {
    if (!dek) {
      setDetectedSuggestion(null);
      return;
    }
    const suggestion = detectSecretFromText(searchQuery);
    setDetectedSuggestion(suggestion);
  }, [dek, searchQuery]);

  const handleGoogleSignIn = useCallback(async () => {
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

  const handleCredentialsLogin = useCallback(
    async (params: { username: string; password: string; pin6?: string }) => {
      try {
        const res = await loginCredentialAccount(params);
        if (!res.ok) {
          return res;
        }
        saveLastSession(res.session);
        setSession(res.session);
        setAuthError(null);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Connexion impossible.' };
      }
    },
    []
  );

  const handleCredentialsRegister = useCallback(
    async (params: { username: string; password: string; pin6?: string }) => {
      try {
        const res = await registerCredentialAccount(params);
        if (!res.ok) {
          return res;
        }
        saveLastSession(res.session);
        setSession(res.session);
        setAuthError(null);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Création impossible.' };
      }
    },
    []
  );

  const handleSignOut = useCallback(async () => {
    const prevProvider = session?.provider;
    if (session) {
      clearDeviceBiometrics(session.uid);
    }
    clearLocalSessionOnly();
    setDek(null);
    setSecrets([]);
    setVaultMeta(null);
    setSheet({ open: false });
    setShowWidgetModal(false);
    setShowNoteModal(false);
    setSession(null);
    if (prevProvider === 'google') {
      try {
        await signOut(auth);
      } catch {
        // ignore offline signOut
      }
    }
  }, [session]);

  const handleSetupPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!session) return false;
      const newDek = await generateVaultKey();
      const meta = await createVaultMetaEnvelope(session.uid, pin, newDek);
      await persistVaultMeta(session.uid, meta, session.provider);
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
      const saved = await saveEncryptedSecret(
        session.uid,
        dek,
        payload,
        existingId,
        session.provider
      );
      setSecrets((prev) =>
        [saved, ...prev.filter((item) => item.id !== saved.id)].sort(
          (a, b) => b.updatedAtMs - a.updatedAtMs
        )
      );
    },
    [dek, session]
  );

  const handleImportSecrets = useCallback(
    async (items: SecretPayload[]) => {
      if (!session || !dek) return;
      const added: DecryptedSecret[] = [];
      for (const item of items) {
        const saved = await saveEncryptedSecret(
          session.uid,
          dek,
          item,
          undefined,
          session.provider
        );
        added.push(saved);
      }
      setSecrets((prev) =>
        [...added, ...prev].sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      );
    },
    [dek, session]
  );

  const handleDeleteSecret = useCallback(
    async (id: string) => {
      if (!session) return;
      await removeEncryptedSecret(session.uid, id, session.provider);
      setSecrets((prev) => prev.filter((item) => item.id !== id));
    },
    [session]
  );

  const handleLock = useCallback(() => {
    setSheet({ open: false });
    setShowWidgetModal(false);
    setShowNoteModal(false);
    setDek(null);
  }, []);

  const filteredSecrets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return secrets.filter((item) => {
      if (activeFilter !== 'all' && item.type !== activeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.username && item.username.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q))
      );
    });
  }, [activeFilter, searchQuery, secrets]);

  if (showSplash) {
    return <SplashScreen onDone={() => setShowSplash(false)} />;
  }

  if (!authReady && !session) {
    return <div className="min-h-dvh bg-[var(--bg-canvas)]" />;
  }

  if (!session) {
    return (
      <AuthView
        onGoogleSignIn={handleGoogleSignIn}
        onCredentialsLogin={handleCredentialsLogin}
        onCredentialsRegister={handleCredentialsRegister}
        error={authError}
      />
    );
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

          <nav className="flex items-center gap-1.5 shrink-0" aria-label="Actions">
            <button
              type="button"
              onClick={() => setShowWidgetModal(true)}
              aria-label="Widget et remplissage automatique"
              title="Widget iSecrets"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 whitespace-nowrap shrink-0"
            >
              <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Widget</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNoteModal(true)}
              aria-label="Exporter ou importer vers Note"
              title="Fichier Note"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Notes</span>
            </button>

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
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-28 pt-5">
        <div className="space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.75}
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un secret…"
              aria-label="Rechercher un secret"
              className="h-11 w-full rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] pl-11 pr-10 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--text-primary)] focus:bg-[var(--bg-surface)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Effacer la recherche"
                className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>

          {detectedSuggestion && (
            <div className="fade-in flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                  {detectedSuggestion.label}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  Enregistrer ce secret dans iSecrets ?
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDetectedSuggestion(null)}
                  className="h-9 rounded-lg px-2.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  Ignorer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const draft = detectedSuggestion.draft;
                    setSearchQuery('');
                    setDetectedSuggestion(null);
                    setSheet({ open: true, mode: 'create', draft });
                  }}
                  className="h-9 rounded-lg bg-[var(--accent-bg)] px-3.5 text-xs font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-85"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          )}

          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filtrer par catégorie"
          >
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeFilter === tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`h-9 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeFilter === tab.id
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          {filteredSecrets.length === 0 ? (
            <div className="flex min-h-[48dvh] flex-col items-center justify-center text-center">
              <p className="text-sm text-[var(--text-muted)]">
                {secrets.length === 0 ? 'Aucun secret.' : 'Aucun résultat.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSecrets.map((secret) => (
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
        </div>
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
          initialDraft={sheet.mode === 'create' ? sheet.draft : null}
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

      {showWidgetModal && (
        <AutofillWidgetModal
          secrets={secrets}
          onClose={() => setShowWidgetModal(false)}
          onRequestSaveDraft={(draft) => setSheet({ open: true, mode: 'create', draft })}
          onSelectSecretForView={(selected) =>
            setSheet({ open: true, mode: 'view', secret: selected })
          }
        />
      )}

      {showNoteModal && (
        <NoteTransferModal
          session={session}
          secrets={secrets}
          onClose={() => setShowNoteModal(false)}
          onImportSecrets={handleImportSecrets}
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
