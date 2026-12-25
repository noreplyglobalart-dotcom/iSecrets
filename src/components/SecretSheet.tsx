import { Check, Copy, Eye, EyeOff, Pencil, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import {
  API_SERVICES,
  DEFAULT_CATEGORIES,
  PASSWORD_SITES,
  type ApiServiceId,
  type AuthMethod,
  type DecryptedSecret,
  type PasswordSiteId,
  type SecretPayload,
  type SecretType,
} from '../types';
import { ApiServiceIcon, AppleIcon, GoogleIcon, SamsungPassIcon, SiteIcon } from './BrandIcons';

interface SecretSheetProps {
  mode: 'view' | 'create' | 'edit';
  secret?: DecryptedSecret | null;
  initialDraft?: Partial<SecretPayload> | null;
  onClose: () => void;
  onSave: (payload: SecretPayload, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSwitchToEdit: () => void;
}

const TYPE_OPTIONS: { id: SecretType; label: string }[] = [
  { id: 'password', label: 'Mot de passe' },
  { id: 'api_key', label: 'Clé API' },
  { id: 'number', label: 'Numéro' },
  { id: 'note', label: 'Note' },
  { id: 'project', label: 'Projet' },
];

export function SecretSheet({
  mode,
  secret,
  initialDraft,
  onClose,
  onSave,
  onDelete,
  onSwitchToEdit,
}: SecretSheetProps) {
  const initialType = secret?.type ?? initialDraft?.type ?? 'password';
  const [type, setType] = useState<SecretType>(initialType);
  const [category, setCategory] = useState(
    secret?.category ?? initialDraft?.category ?? DEFAULT_CATEGORIES[initialType]
  );
  const [categoryTouched, setCategoryTouched] = useState(
    Boolean(secret || initialDraft?.category)
  );
  const [title, setTitle] = useState(secret?.title ?? initialDraft?.title ?? '');
  const [value, setValue] = useState(secret?.value ?? initialDraft?.value ?? '');
  const [username, setUsername] = useState(secret?.username ?? initialDraft?.username ?? '');
  const [authMethod, setAuthMethod] = useState<AuthMethod>(
    secret?.authMethod ?? initialDraft?.authMethod ?? 'standard'
  );
  const [siteId, setSiteId] = useState<PasswordSiteId>(
    secret?.siteId ?? initialDraft?.siteId ?? 'github'
  );
  const [serviceId, setServiceId] = useState<ApiServiceId>(
    secret?.serviceId ?? initialDraft?.serviceId ?? 'google_ai_studio'
  );
  const [notes, setNotes] = useState(secret?.notes ?? initialDraft?.notes ?? '');

  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTypeChange = (nextType: SecretType) => {
    setType(nextType);
    if (!categoryTouched) {
      setCategory(DEFAULT_CATEGORIES[nextType]);
    }
    setError(null);
  };

  const handleSiteSelect = (id: PasswordSiteId) => {
    setSiteId(id);
    const meta = PASSWORD_SITES.find((s) => s.id === id);
    if (meta && id !== 'other' && (!title || PASSWORD_SITES.some((s) => s.label === title))) {
      setTitle(meta.label);
    }
  };

  const handleServiceSelect = (id: ApiServiceId) => {
    setServiceId(id);
    const meta = API_SERVICES.find((s) => s.id === id);
    if (
      meta &&
      id !== 'other' &&
      (!title || API_SERVICES.some((s) => s.defaultEnvKey === title))
    ) {
      setTitle(meta.defaultEnvKey);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanCategory = category.trim() || DEFAULT_CATEGORIES[type];
    const cleanValue = value.trim();

    if (!cleanTitle) {
      setError('Indiquez un nom.');
      return;
    }
    if (!cleanValue && !(type === 'password' && authMethod !== 'standard')) {
      setError('Indiquez une valeur.');
      return;
    }

    const fallbackAuthValue =
      authMethod === 'google'
        ? 'Connexion Google'
        : authMethod === 'apple'
          ? 'Connexion Apple'
          : 'Connexion Samsung Pass';

    const payload: SecretPayload = {
      type,
      category: cleanCategory,
      title: cleanTitle,
      value: cleanValue || fallbackAuthValue,
      ...(type === 'password'
        ? {
            siteId,
            authMethod,
            username: username.trim() || undefined,
          }
        : {}),
      ...(type === 'api_key' ? { serviceId } : {}),
      ...(type === 'project' || type === 'note' ? { notes: notes.trim() || undefined } : {}),
    };

    setSaving(true);
    setError(null);
    try {
      await onSave(payload, mode === 'edit' ? secret?.id : undefined);
      onClose();
    } catch {
      setError('Erreur lors de l’enregistrement.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!secret) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    try {
      await onDelete(secret.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const authLabel =
    secret?.authMethod === 'google'
      ? 'Google'
      : secret?.authMethod === 'apple'
        ? 'Apple'
        : 'Samsung Pass';

  return (
    <div
      className="fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 pb-safe pt-5 text-[var(--text-primary)] sm:max-w-md sm:rounded-2xl sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {mode === 'view' && secret?.type === 'password' && secret.siteId && (
              <SiteIcon id={secret.siteId} className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />
            )}
            {mode === 'view' && secret?.type === 'api_key' && secret.serviceId && (
              <ApiServiceIcon
                id={secret.serviceId}
                className="h-4 w-4 shrink-0 text-[var(--text-primary)]"
              />
            )}
            <h2 className="truncate text-base font-semibold tracking-tight">
              {mode === 'view' ? secret?.title : mode === 'edit' ? 'Modifier' : 'Nouveau secret'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {mode === 'view' && secret ? (
          <div className="mt-5 space-y-5">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <span>{secret.category}</span>
              {secret.type === 'password' && secret.authMethod && secret.authMethod !== 'standard' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    {secret.authMethod === 'google' && <GoogleIcon className="h-3 w-3" />}
                    {secret.authMethod === 'apple' && <AppleIcon className="h-3 w-3" />}
                    {secret.authMethod === 'samsung_pass' && <SamsungPassIcon className="h-3 w-3" />}
                    <span>{authLabel}</span>
                  </span>
                </>
              )}
              {secret.type === 'api_key' && secret.serviceId && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {API_SERVICES.find((s) => s.id === secret.serviceId)?.label || 'API'}
                  </span>
                </>
              )}
            </div>

            {secret.username && (
              <div>
                <p className="text-xs text-[var(--text-muted)]">Identifiant</p>
                <p className="mt-1 break-all font-mono text-sm text-[var(--text-primary)]">
                  {secret.username}
                </p>
              </div>
            )}

            <div>
              <p className="text-xs text-[var(--text-muted)]">Valeur</p>
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-3">
                <span
                  className={`min-w-0 flex-1 break-all font-mono text-sm tabular-nums ${
                    revealed ? 'text-[var(--text-primary)]' : 'tracking-[0.2em] text-[var(--text-secondary)]'
                  }`}
                >
                  {revealed ? secret.value : '••••••••••••'}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => !prev)}
                    aria-label={revealed ? 'Masquer' : 'Afficher'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  >
                    {revealed ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(secret.value)}
                    aria-label="Copier"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  >
                    {copied ? (
                      <Check className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Copy className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {secret.notes && (
              <div>
                <p className="text-xs text-[var(--text-muted)]">Détails</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">
                  {secret.notes}
                </p>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onSwitchToEdit}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75"
              >
                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Modifier</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDelete()}
                className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-medium transition-opacity hover:opacity-85 ${
                  confirmDelete
                    ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                    : 'border border-[var(--border-hairline)] text-[var(--text-secondary)]'
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{confirmDelete ? 'Confirmer' : 'Supprimer'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div className="flex gap-1 overflow-x-auto rounded-xl bg-[var(--bg-subtle)] p-1">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleTypeChange(opt.id)}
                  className={`flex-1 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    type === opt.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {type === 'password' && (
              <>
                <div>
                  <label className="block text-xs text-[var(--text-muted)]">Site</label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {PASSWORD_SITES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSiteSelect(s.id)}
                        className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs transition-colors ${
                          siteId === s.id
                            ? 'border-[var(--text-primary)] bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <SiteIcon id={s.id} className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)]">Connexion</label>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {(
                      [
                        { id: 'standard', label: 'Standard' },
                        { id: 'google', label: 'Google' },
                        { id: 'apple', label: 'Apple' },
                        { id: 'samsung_pass', label: 'Samsung Pass' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAuthMethod(m.id)}
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors ${
                          authMethod === m.id
                            ? 'border-[var(--text-primary)] bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {m.id === 'google' && <GoogleIcon className="h-3.5 w-3.5 shrink-0" />}
                        {m.id === 'apple' && <AppleIcon className="h-3.5 w-3.5 shrink-0" />}
                        {m.id === 'samsung_pass' && <SamsungPassIcon className="h-3.5 w-3.5 shrink-0" />}
                        <span className="truncate">{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {type === 'api_key' && (
              <div>
                <label className="block text-xs text-[var(--text-muted)]">Service</label>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {API_SERVICES.map((svc) => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => handleServiceSelect(svc.id)}
                      className={`flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                        serviceId === svc.id
                          ? 'border-[var(--text-primary)] bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <ApiServiceIcon id={svc.id} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{svc.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="secret-category" className="block text-xs text-[var(--text-muted)]">
                Catégorie / fichier
              </label>
              <input
                id="secret-category"
                type="text"
                value={category}
                onChange={(e) => {
                  setCategoryTouched(true);
                  setCategory(e.target.value);
                }}
                placeholder={DEFAULT_CATEGORIES[type]}
                className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              />
            </div>

            <div>
              <label htmlFor="secret-title" className="block text-xs text-[var(--text-muted)]">
                {type === 'api_key' ? 'Nom de variable' : type === 'project' ? 'Nom du projet' : 'Nom'}
              </label>
              <input
                id="secret-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  type === 'api_key'
                    ? 'GEMINI_API_KEY'
                    : type === 'password'
                      ? 'GitHub'
                      : type === 'number'
                        ? 'Code porte'
                        : type === 'project'
                          ? 'Nom du projet'
                          : 'Mémo'
                }
                className={`mt-1.5 h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)] ${
                  type === 'api_key' ? 'font-mono' : ''
                }`}
              />
            </div>

            {type === 'password' && (
              <div>
                <label htmlFor="secret-username" className="block text-xs text-[var(--text-muted)]">
                  Identifiant (optionnel)
                </label>
                <input
                  id="secret-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="nom@domaine.com"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                />
              </div>
            )}

            <div>
              <label htmlFor="secret-value" className="block text-xs text-[var(--text-muted)]">
                {type === 'note'
                  ? 'Contenu'
                  : type === 'project'
                    ? 'Résumé / lien'
                    : type === 'number'
                      ? 'Numéro / code'
                      : type === 'api_key'
                        ? 'Valeur secrète'
                        : authMethod !== 'standard'
                          ? 'Mot de passe (optionnel)'
                          : 'Mot de passe'}
              </label>
              {type === 'note' || type === 'project' ? (
                <textarea
                  id="secret-value"
                  rows={3}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="…"
                  className="mt-1.5 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                />
              ) : (
                <div className="relative mt-1.5">
                  <input
                    id="secret-value"
                    type={revealed ? 'text' : 'password'}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-3.5 pr-11 font-mono text-sm text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => !prev)}
                    aria-label={revealed ? 'Masquer' : 'Afficher'}
                    className="absolute right-1.5 top-1 inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {revealed ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.75} />
                    )}
                  </button>
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs text-[var(--text-secondary)]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="mt-2 h-12 w-full rounded-xl bg-[var(--accent-bg)] text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {saving ? 'Chiffrement…' : 'Enregistrer'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
