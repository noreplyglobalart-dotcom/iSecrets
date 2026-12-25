import { Delete, Fingerprint, LogOut } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface LockScreenProps {
  mode: 'unlock' | 'setup' | 'offer_biometrics';
  email: string;
  biometricsAvailable: boolean;
  biometricsEnrolled: boolean;
  onUnlockWithPin: (pin: string) => Promise<boolean>;
  onSetupPin: (pin: string) => Promise<boolean>;
  onUnlockWithBiometrics: () => Promise<boolean>;
  onEnrollBiometrics: () => Promise<boolean>;
  onSkipBiometrics: () => void;
  onSignOut: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

export function LockScreen({
  mode,
  email,
  biometricsAvailable,
  biometricsEnrolled,
  onUnlockWithPin,
  onSetupPin,
  onUnlockWithBiometrics,
  onEnrollBiometrics,
  onSkipBiometrics,
  onSignOut,
}: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number>(0);

  const canShowBioButton = mode === 'unlock' && biometricsAvailable && biometricsEnrolled;

  const triggerBiometrics = useCallback(async () => {
    if (busy || !canShowBioButton) return;
    setBusy(true);
    setError(null);
    try {
      const ok = await onUnlockWithBiometrics();
      if (!ok) {
        setError('Utilisez votre code PIN.');
      }
    } finally {
      setBusy(false);
    }
  }, [busy, canShowBioButton, onUnlockWithBiometrics]);

  const handleDigit = useCallback(
    async (digit: string) => {
      if (busy) return;
      if (lockedUntil > Date.now()) {
        setError('Patientez quelques secondes.');
        return;
      }
      if (pin.length >= 4) return;

      const next = pin + digit;
      setPin(next);
      setError(null);

      if (next.length < 4) return;

      if (mode === 'setup') {
        if (!firstPin) {
          window.setTimeout(() => {
            setFirstPin(next);
            setPin('');
          }, 120);
          return;
        }
        if (next !== firstPin) {
          setError('Codes différents. Réessayez.');
          setFirstPin(null);
          setPin('');
          return;
        }
        setBusy(true);
        try {
          const ok = await onSetupPin(next);
          if (!ok) {
            setError('Impossible de créer le code.');
            setFirstPin(null);
            setPin('');
          }
        } finally {
          setBusy(false);
        }
        return;
      }

      setBusy(true);
      try {
        const ok = await onUnlockWithPin(next);
        if (!ok) {
          const nextAttempts = attempts + 1;
          setAttempts(nextAttempts);
          if (nextAttempts >= 5) {
            setLockedUntil(Date.now() + 15_000);
            setError('Trop de tentatives. Patientez 15 s.');
          } else {
            setError('Code incorrect.');
          }
          setPin('');
        }
      } finally {
        setBusy(false);
      }
    },
    [attempts, busy, firstPin, lockedUntil, mode, onSetupPin, onUnlockWithPin, pin]
  );

  const handleBackspace = useCallback(() => {
    if (busy || pin.length === 0) return;
    setPin((prev) => prev.slice(0, -1));
    setError(null);
  }, [busy, pin.length]);

  useEffect(() => {
    if (mode === 'offer_biometrics') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        void handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleDigit, mode]);

  if (mode === 'offer_biometrics') {
    return (
      <main className="fade-in flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-[var(--text-primary)]">
        <div className="w-full max-w-xs text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
            <Fingerprint className="h-6 w-6" strokeWidth={1.6} />
          </div>
          <h1 className="mt-5 text-lg font-semibold tracking-tight">
            Déverrouillage de l’appareil
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Utiliser la biométrie ou le code système pour ouvrir iSecrets.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void onEnrollBiometrics().finally(() => setBusy(false));
            }}
            className="mt-8 h-12 w-full rounded-xl bg-[var(--accent-bg)] text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Activation…' : 'Activer'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onSkipBiometrics}
            className="mt-3 h-11 w-full rounded-xl text-sm text-[var(--text-secondary)] transition-opacity hover:opacity-75"
          >
            Plus tard
          </button>
        </div>
      </main>
    );
  }

  const title =
    mode === 'setup'
      ? firstPin
        ? 'Confirmer le code PIN'
        : 'Créer un code PIN'
      : 'iSecrets';

  const subtitle =
    mode === 'setup'
      ? '4 chiffres pour chiffrer vos secrets'
      : email;

  return (
    <main className="fade-in flex min-h-dvh flex-col items-center justify-between bg-[var(--bg-canvas)] px-6 py-10 text-[var(--text-primary)]">
      <div className="flex w-full max-w-xs justify-end">
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Se déconnecter"
          title="Se déconnecter"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[var(--text-muted)] transition-opacity hover:opacity-70"
        >
          <LogOut className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>

      <div className="flex w-full max-w-[280px] flex-col items-center">
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1.5 max-w-full truncate text-xs text-[var(--text-muted)]">{subtitle}</p>

        <div className="mt-8 flex items-center gap-4" aria-label="Saisie du code PIN">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-3 w-3 rounded-full border transition-colors duration-150 ${
                idx < pin.length
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)]'
                  : 'border-[var(--border-strong)] bg-transparent'
              }`}
            />
          ))}
        </div>

        <p className="mt-4 h-4 text-center text-xs text-[var(--text-secondary)]" role="alert">
          {error || ''}
        </p>

        <div className="mt-6 grid w-full grid-cols-3 gap-x-5 gap-y-4">
          {KEYS.map((key) => {
            if (key === 'bio') {
              if (!canShowBioButton) return <div key={key} className="h-16" />;
              return (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => void triggerBiometrics()}
                  aria-label="Déverrouillage biométrique"
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:opacity-60"
                >
                  <Fingerprint className="h-6 w-6" strokeWidth={1.6} />
                </button>
              );
            }

            if (key === 'del') {
              return (
                <button
                  key={key}
                  type="button"
                  disabled={busy || pin.length === 0}
                  onClick={handleBackspace}
                  aria-label="Effacer"
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] active:opacity-60 disabled:opacity-30"
                >
                  <Delete className="h-5 w-5" strokeWidth={1.6} />
                </button>
              );
            }

            return (
              <button
                key={key}
                type="button"
                disabled={busy}
                onClick={() => void handleDigit(key)}
                className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-2xl font-normal tabular-nums text-[var(--text-primary)] transition-opacity hover:opacity-80 active:opacity-60 disabled:opacity-40"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-10" />
    </main>
  );
}
