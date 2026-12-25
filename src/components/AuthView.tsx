import { useState } from 'react';
import { GoogleIcon } from './BrandIcons';

interface AuthViewProps {
  onSignIn: () => Promise<void>;
  error: string | null;
}

export function AuthView({ onSignIn, error }: AuthViewProps) {
  const [submitting, setSubmitting] = useState(false);

  const handleClick = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSignIn();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="fade-in flex min-h-dvh flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-[var(--text-primary)]">
      <div className="w-full max-w-xs text-center">
        <h1 className="text-3xl font-semibold tracking-tight">iSecrets</h1>

        <button
          type="button"
          onClick={() => void handleClick()}
          disabled={submitting}
          className="mt-10 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 text-sm font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 disabled:opacity-50 whitespace-nowrap"
        >
          <GoogleIcon className="h-4 w-4 shrink-0" />
          <span>{submitting ? 'Connexion…' : 'Sign in with Google'}</span>
        </button>

        {error && (
          <p className="mt-4 text-xs text-[var(--text-secondary)]" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
