import { Check, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { detectSecretFromText, saveToBrowserCredentialManager } from '../lib/secretDetector';
import type { DecryptedSecret, SecretPayload } from '../types';
import { AndroidIcon, ApiServiceIcon, ChromeIcon, SamsungPassIcon, SiteIcon } from './BrandIcons';

interface AutofillWidgetModalProps {
  secrets: DecryptedSecret[];
  onClose: () => void;
  onRequestSaveDraft: (draft: Partial<SecretPayload>) => void;
  onSelectSecretForView: (secret: DecryptedSecret) => void;
}

const DOC_LINKS = [
  {
    id: 'android-autofill',
    title: 'Android Autofill Framework',
    subtitle: 'Service de remplissage automatique système (AutofillService)',
    url: 'https://developer.android.com/identity/autofill',
    platform: 'android' as const,
  },
  {
    id: 'android-credman',
    title: 'Android Credential Manager & Samsung Pass',
    subtitle: 'Clés d’accès, mots de passe et fournisseurs tiers sur Android',
    url: 'https://developer.android.com/identity/sign-in/credential-manager',
    platform: 'samsung' as const,
  },
  {
    id: 'chrome-cred-api',
    title: 'Chrome Credential Management API',
    subtitle: 'Enregistrement et remplissage automatique dans Google Chrome',
    url: 'https://developer.mozilla.org/fr/docs/Web/API/Credential_Management_API',
    platform: 'chrome' as const,
  },
  {
    id: 'chrome-autofill',
    title: 'Chrome Identity & Password Manager',
    subtitle: 'Bonnes pratiques Chrome pour formulaires et WebAuthn',
    url: 'https://developer.chrome.com/docs/identity',
    platform: 'chrome' as const,
  },
];

export function AutofillWidgetModal({
  secrets,
  onClose,
  onRequestSaveDraft,
  onSelectSecretForView,
}: AutofillWidgetModalProps) {
  const [testIdentifier, setTestIdentifier] = useState('');
  const [testSecret, setTestSecret] = useState('');
  const [showAutofillMenu, setShowAutofillMenu] = useState(false);
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [browserSaved, setBrowserSaved] = useState(false);

  const detected = detectSecretFromText(testSecret);

  const handleSecretChange = (val: string) => {
    setTestSecret(val);
    if (val.trim().length >= 8) {
      setShowSavePrompt(true);
    } else {
      setShowSavePrompt(false);
    }
  };

  const handleApplyAutofill = (item: DecryptedSecret) => {
    if (item.username) setTestIdentifier(item.username);
    else setTestIdentifier(item.title);
    setTestSecret(item.value);
    setShowAutofillMenu(false);
    setShowSavePrompt(false);
  };

  const handleTriggerSave = async () => {
    const draft: Partial<SecretPayload> = detected
      ? detected.draft
      : {
          type: 'password',
          category: 'Mots de passe',
          title: testIdentifier.trim() || 'Nouveau compte',
          username: testIdentifier.trim() || undefined,
          value: testSecret.trim(),
        };

    if (testIdentifier.trim() && testSecret.trim()) {
      const stored = await saveToBrowserCredentialManager({
        id: testIdentifier.trim(),
        password: testSecret.trim(),
        name: draft.title,
      });
      if (stored) setBrowserSaved(true);
    }

    onClose();
    onRequestSaveDraft(draft);
  };

  return (
    <div
      className="fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Widget iSecrets et remplissage automatique"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 pb-safe pt-5 text-[var(--text-primary)] sm:max-w-lg sm:rounded-2xl sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4" strokeWidth={1.75} />
            <h2 className="text-base font-semibold tracking-tight">
              Widget iSecrets · Remplissage automatique
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="mt-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-primary)]">
              Détection en direct (Enregistrer / Autoremplir)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <SamsungPassIcon className="h-3 w-3" />
              <span>Samsung Pass · Chrome · Android</span>
            </span>
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="relative">
              <input
                type="text"
                value={testIdentifier}
                onFocus={() => setShowAutofillMenu(true)}
                onChange={(e) => setTestIdentifier(e.target.value)}
                placeholder="Identifiant ou domaine (cliquer pour autoremplir)…"
                className="h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              />

              {showAutofillMenu && secrets.length > 0 && (
                <div className="fade-in mt-1.5 max-h-40 overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1.5">
                  <div className="flex items-center justify-between px-2 py-1 text-[11px] text-[var(--text-muted)]">
                    <span>Autoremplir avec iSecrets</span>
                    <button
                      type="button"
                      onClick={() => setShowAutofillMenu(false)}
                      className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      Masquer
                    </button>
                  </div>
                  {secrets.slice(0, 6).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleApplyAutofill(s)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[var(--bg-subtle)]"
                    >
                      <span className="flex items-center gap-2 truncate font-medium text-[var(--text-primary)]">
                        {s.type === 'password' && s.siteId && (
                          <SiteIcon id={s.siteId} className="h-3.5 w-3.5 shrink-0" />
                        )}
                        {s.type === 'api_key' && s.serviceId && (
                          <ApiServiceIcon id={s.serviceId} className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate">{s.title}</span>
                      </span>
                      <span className="ml-2 shrink-0 text-[11px] text-[var(--text-muted)]">
                        {s.username || s.category}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <input
              type="password"
              value={testSecret}
              onFocus={() => setShowAutofillMenu(true)}
              onChange={(e) => handleSecretChange(e.target.value)}
              placeholder="Saisir ou coller un mot de passe / une clé API…"
              className="h-10 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
            />
          </div>

          {showSavePrompt && (
            <div className="fade-in mt-3 flex items-center justify-between gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                  {detected ? detected.label : 'Secret détecté'}
                </p>
                <p className="truncate text-[11px] text-[var(--text-muted)]">
                  Ajouter dans vos secrets iSecrets
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleTriggerSave()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3 text-xs font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-85"
              >
                {browserSaved ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                <span>Enregistrer</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-5">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">
            Accès rapide des secrets
          </h3>
          {secrets.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              Aucun secret enregistré pour le moment.
            </p>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {secrets.slice(0, 4).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectSecretForView(s);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5 text-left text-xs transition-colors hover:border-[var(--border-strong)]"
                >
                  {s.type === 'password' && s.siteId ? (
                    <SiteIcon id={s.siteId} className="h-3.5 w-3.5 shrink-0" />
                  ) : s.type === 'api_key' && s.serviceId ? (
                    <ApiServiceIcon id={s.serviceId} className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                  )}
                  <span className="truncate font-medium text-[var(--text-primary)]">{s.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6">
          <h3 className="text-xs font-medium text-[var(--text-muted)]">
            Documentations officielles (Android, Chrome & Samsung Pass)
          </h3>
          <div className="mt-2 space-y-2">
            {DOC_LINKS.map((docItem) => (
              <a
                key={docItem.id}
                href={docItem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {docItem.platform === 'android' && (
                    <AndroidIcon className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />
                  )}
                  {docItem.platform === 'samsung' && (
                    <SamsungPassIcon className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />
                  )}
                  {docItem.platform === 'chrome' && (
                    <ChromeIcon className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--text-primary)]">
                      {docItem.title}
                    </p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">
                      {docItem.subtitle}
                    </p>
                  </div>
                </div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
