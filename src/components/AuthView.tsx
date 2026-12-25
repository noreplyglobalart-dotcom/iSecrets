import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { checkCredentialUsername } from '../lib/customAuth';
import { GoogleIcon } from './BrandIcons';

interface AuthViewProps {
  onGoogleSignIn: () => Promise<void>;
  onCredentialsLogin: (params: {
    username: string;
    password: string;
    pin6?: string;
  }) => Promise<{ ok: boolean; requiresPin6?: boolean; error?: string }>;
  onCredentialsRegister: (params: {
    username: string;
    password: string;
    pin6?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  error: string | null;
}

export function AuthView({
  onGoogleSignIn,
  onCredentialsLogin,
  onCredentialsRegister,
  error,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pin6, setPin6] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Firestore-verified correspondence flag for smooth 6-digit card reveal
  const [requiresPin6, setRequiresPin6] = useState(false);
  const [enablePin6OnRegister, setEnablePin6OnRegister] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Check username correspondence in Firestore while typing in login mode
  useEffect(() => {
    if (mode !== 'login') {
      setRequiresPin6(false);
      return;
    }
    const clean = username.trim();
    if (clean.length < 3) {
      setRequiresPin6(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await checkCredentialUsername(clean);
        if (!cancelled) {
          setRequiresPin6(Boolean(res.matched && res.requiresPin6));
        }
      } catch {
        // Offline or unreachable
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [mode, username]);

  const handleGoogleClick = async () => {
    if (submitting) return;
    setLocalError(null);
    setSubmitting(true);
    try {
      await onGoogleSignIn();
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setLocalError(null);

    const cleanUser = username.trim();
    if (cleanUser.length < 3) {
      setLocalError('Nom d’utilisateur : 3 caractères minimum.');
      return;
    }
    if (password.length < 4) {
      setLocalError('Mot de passe : 4 caractères minimum.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await onCredentialsLogin({
          username: cleanUser,
          password,
          pin6: requiresPin6 ? pin6.trim() : undefined,
        });
        if (!res.ok) {
          if (res.requiresPin6) {
            setRequiresPin6(true);
          }
          setLocalError(res.error || 'Identifiants incorrects.');
        }
      } else {
        if (enablePin6OnRegister && !/^\d{6}$/.test(pin6.trim())) {
          setLocalError('Le code de sécurité doit contenir 6 chiffres.');
          setSubmitting(false);
          return;
        }
        const res = await onCredentialsRegister({
          username: cleanUser,
          password,
          pin6: enablePin6OnRegister ? pin6.trim() : undefined,
        });
        if (!res.ok) {
          setLocalError(res.error || 'Création impossible.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError || error;

  return (
    <main className="fade-in flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 py-10 text-[var(--text-primary)]">
      <div className="w-full max-w-sm">
        <div className="text-center">
          <h1 className="text-3xl font-semibold tracking-tight">iSecrets</h1>
        </div>

        <button
          type="button"
          onClick={() => void handleGoogleClick()}
          disabled={submitting}
          className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 disabled:opacity-50 whitespace-nowrap"
        >
          <GoogleIcon className="h-4 w-4 shrink-0" />
          <span>Sign in with Google</span>
        </button>

        <div className="my-6 flex items-center gap-3">
          <span className="h-px flex-1 bg-[var(--border-hairline)]" />
          <span className="text-xs text-[var(--text-muted)]">ou</span>
          <span className="h-px flex-1 bg-[var(--border-hairline)]" />
        </div>

        <div className="flex rounded-xl bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setLocalError(null);
              setPin6('');
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-medium transition-colors ${
              mode === 'login'
                ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Connexion
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setLocalError(null);
              setRequiresPin6(false);
              setPin6('');
            }}
            className={`flex-1 rounded-lg py-2 text-xs font-medium transition-colors ${
              mode === 'register'
                ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Créer un compte
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <div>
            <label htmlFor="auth-username" className="block text-xs text-[var(--text-muted)]">
              Nom d’utilisateur
            </label>
            <input
              id="auth-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="identifiant"
              className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs text-[var(--text-muted)]">
              Mot de passe
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-3.5 pr-11 text-sm text-[var(--text-primary)] outline-none transition-colors focus:border-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Masquer' : 'Afficher'}
                className="absolute right-1.5 top-1 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          {mode === 'login' && requiresPin6 && (
            <div className="fade-in rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              <label htmlFor="auth-pin6" className="block text-xs font-medium text-[var(--text-primary)]">
                Code à 6 chiffres
              </label>
              <input
                id="auth-pin6"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                value={pin6}
                onChange={(e) => setPin6(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="mt-2 h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-center font-mono text-base tracking-[0.4em] tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              />
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-3 pt-1">
              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={enablePin6OnRegister}
                  onChange={(e) => {
                    setEnablePin6OnRegister(e.target.checked);
                    if (!e.target.checked) setPin6('');
                  }}
                  className="h-4 w-4 accent-[var(--text-primary)]"
                />
                <span>Protéger par un code à 6 chiffres</span>
              </label>

              {enablePin6OnRegister && (
                <div className="fade-in rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                  <label htmlFor="reg-pin6" className="block text-xs font-medium text-[var(--text-primary)]">
                    Code à 6 chiffres
                  </label>
                  <input
                    id="reg-pin6"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin6}
                    onChange={(e) => setPin6(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="mt-2 h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 text-center font-mono text-base tracking-[0.4em] tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                  />
                </div>
              )}
            </div>
          )}

          {displayError && (
            <p className="text-xs text-[var(--text-secondary)]" role="alert">
              {displayError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 h-12 w-full rounded-xl bg-[var(--accent-bg)] text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting
              ? 'Vérification…'
              : mode === 'login'
                ? 'Se connecter'
                : 'Créer le compte'}
          </button>
        </form>
      </div>
    </main>
  );
}
