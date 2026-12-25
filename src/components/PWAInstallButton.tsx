import { Download, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Installer l’application"
        title="Installer"
        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
        <span>Installer</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Installer sur iOS"
          title="Installer"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Installer</span>
        </button>

        {showIOSGuide && (
          <div
            className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
            role="dialog"
            aria-modal="true"
            aria-label="Installation sur iOS"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 text-[var(--text-primary)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight">Installer iSecrets</h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fermer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                <li>1. Appuyez sur le bouton Partager de Safari.</li>
                <li>2. Sélectionnez « Sur l’écran d’accueil ».</li>
                <li>3. Confirmez en appuyant sur « Ajouter ».</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 h-11 w-full rounded-xl bg-[var(--accent-bg)] text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
