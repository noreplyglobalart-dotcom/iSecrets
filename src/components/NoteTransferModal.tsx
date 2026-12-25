import { Check, Copy, Download, FileText, Lock, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { fetchSessionHasPin6, saveSessionPin6, verifySessionPin6 } from '../lib/customAuth';
import type { CachedUserSession, DecryptedSecret, SecretPayload } from '../types';

interface NoteTransferModalProps {
  session: CachedUserSession;
  secrets: DecryptedSecret[];
  onClose: () => void;
  onImportSecrets: (items: SecretPayload[]) => Promise<void>;
}

function formatSecretsAsNote(secrets: DecryptedSecret[]): string {
  const header = `iSecrets — Export Note (${new Date().toISOString().slice(0, 10)})\n${'─'.repeat(42)}\n\n`;
  const blocks = secrets.map((s) => {
    const lines = [
      `[${s.category}] ${s.title}`,
      `Type: ${s.type}`,
    ];
    if (s.username) lines.push(`Identifiant: ${s.username}`);
    if (s.authMethod && s.authMethod !== 'standard') {
      lines.push(`Connexion: ${s.authMethod}`);
    }
    lines.push(`Valeur: ${s.value}`);
    if (s.notes) lines.push(`Notes: ${s.notes}`);
    return lines.join('\n');
  });
  return header + blocks.join('\n\n');
}

function parseNoteContent(raw: string): SecretPayload[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Support CSV export (e.g., Samsung Pass / Chrome CSV: name,url,username,password,note)
  const lines = trimmed.split(/\r?\n/);
  if (lines.length >= 2 && lines[0].includes(',') && /password|mot|username|url|name/i.test(lines[0])) {
    const cols = lines[0].split(',').map((c) => c.trim().toLowerCase().replace(/^"|"$/g, ''));
    const nameIdx = cols.findIndex((c) => c === 'name' || c === 'title' || c === 'nom');
    const userIdx = cols.findIndex((c) => c === 'username' || c === 'user' || c === 'identifiant');
    const passIdx = cols.findIndex((c) => c === 'password' || c === 'value' || c === 'mot de passe');
    const noteIdx = cols.findIndex((c) => c === 'note' || c === 'notes');

    if (passIdx !== -1) {
      const parsed: SecretPayload[] = [];
      for (let i = 1; i < lines.length; i += 1) {
        const row = lines[i].trim();
        if (!row) continue;
        const cells = row.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const val = cells[passIdx] || '';
        const title = (nameIdx !== -1 ? cells[nameIdx] : '') || 'Importé';
        if (!val) continue;
        parsed.push({
          type: 'password',
          category: 'Importé',
          siteId: 'other',
          authMethod: 'standard',
          title,
          username: userIdx !== -1 ? cells[userIdx] || undefined : undefined,
          value: val,
          notes: noteIdx !== -1 ? cells[noteIdx] || undefined : undefined,
        });
      }
      if (parsed.length > 0) return parsed;
    }
  }

  // Parse structured iSecrets note blocks ([Category] Title / Valeur: ...)
  const blocks = trimmed.split(/\n{2,}/);
  const items: SecretPayload[] = [];
  for (const block of blocks) {
    const bLines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (bLines.length === 0 || bLines[0].startsWith('iSecrets — Export')) continue;
    const headerMatch = bLines[0].match(/^\[(.+?)\]\s+(.+)$/);
    if (headerMatch) {
      const category = headerMatch[1];
      const title = headerMatch[2];
      let value = '';
      let username: string | undefined;
      for (const l of bLines.slice(1)) {
        if (l.startsWith('Valeur:')) value = l.slice('Valeur:'.length).trim();
        else if (l.startsWith('Identifiant:')) username = l.slice('Identifiant:'.length).trim();
      }
      if (value) {
        items.push({
          type: 'note',
          category,
          title,
          value,
          username,
        });
        continue;
      }
    }
    items.push({
      type: 'note',
      category: 'Notes',
      title: bLines[0].slice(0, 60),
      value: bLines.join('\n'),
    });
  }

  return items;
}

export function NoteTransferModal({
  session,
  secrets,
  onClose,
  onImportSecrets,
}: NoteTransferModalProps) {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [hasPin6, setHasPin6] = useState<boolean>(false);
  const [verified, setVerified] = useState(false);

  const [pin6, setPin6] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadStatus = async () => {
      try {
        const exists = await fetchSessionHasPin6(session);
        if (!cancelled) {
          setHasPin6(exists);
        }
      } catch {
        // offline fallback handled gracefully
      } finally {
        if (!cancelled) setLoadingStatus(false);
      }
    };
    void loadStatus();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const handleSetOrVerifyPin6 = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = pin6.trim();
    if (!/^\d{6}$/.test(clean)) {
      setError('Entrez exactement 6 chiffres.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (!hasPin6) {
        const ok = await saveSessionPin6(session, clean);
        if (!ok) {
          setError('Impossible d’enregistrer le code.');
          return;
        }
        setHasPin6(true);
        setVerified(true);
        return;
      }

      const ok = await verifySessionPin6(session, clean);
      if (!ok) {
        setError('Code à 6 chiffres incorrect.');
        return;
      }
      setVerified(true);
    } catch {
      setError('Vérification indisponible.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadNote = (ext: 'txt' | 'md') => {
    const content = formatSecretsAsNote(secrets);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `isecrets-note-${new Date().toISOString().slice(0, 10)}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyNote = async () => {
    try {
      await navigator.clipboard.writeText(formatSecretsAsNote(secrets));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setImportStatus(null);
    try {
      const text = await file.text();
      const parsed = parseNoteContent(text);
      if (parsed.length === 0) {
        setImportStatus('Aucun secret exploitable détecté.');
        return;
      }
      await onImportSecrets(parsed);
      setImportStatus(`${parsed.length} secret(s) chiffré(s) et importé(s).`);
    } catch {
      setImportStatus('Échec de l’importation.');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Exporter ou importer vers une Note"
      onClick={onClose}
    >
      <div
        className="w-full rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 pb-safe pt-5 text-[var(--text-primary)] sm:max-w-md sm:rounded-2xl sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4 w-4" strokeWidth={1.75} />
            <h2 className="text-base font-semibold tracking-tight">Fichier Note</h2>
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

        {loadingStatus ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            Vérification…
          </div>
        ) : !verified ? (
          <form onSubmit={(e) => void handleSetOrVerifyPin6(e)} className="fade-in mt-5 space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                {hasPin6
                  ? 'Entrez votre code à 6 chiffres pour autoriser l’export ou l’import de vos secrets.'
                  : 'Définissez votre code à 6 chiffres pour sécuriser le transfert vers un fichier Note.'}
              </div>
            </div>

            <div>
              <label htmlFor="note-pin6" className="block text-xs text-[var(--text-muted)]">
                Code à 6 chiffres
              </label>
              <input
                id="note-pin6"
                type="text"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pin6}
                onChange={(e) => {
                  setError(null);
                  setPin6(e.target.value.replace(/\D/g, '').slice(0, 6));
                }}
                placeholder="000000"
                className="mt-1.5 h-12 w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-center font-mono text-lg tracking-[0.45em] tabular-nums text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
              />
            </div>

            {error && (
              <p className="text-xs text-[var(--text-secondary)]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="h-12 w-full rounded-xl bg-[var(--accent-bg)] text-sm font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {busy ? 'Vérification…' : hasPin6 ? 'Vérifier' : 'Définir et continuer'}
            </button>
          </form>
        ) : (
          <div className="fade-in mt-5 space-y-4">
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                Exporter vers un fichier Note ({secrets.length})
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={secrets.length === 0}
                  onClick={() => handleDownloadNote('txt')}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.txt</span>
                </button>
                <button
                  type="button"
                  disabled={secrets.length === 0}
                  onClick={() => handleDownloadNote('md')}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.md</span>
                </button>
                <button
                  type="button"
                  disabled={secrets.length === 0}
                  onClick={() => void handleCopyNote()}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] transition-opacity hover:opacity-75 disabled:opacity-40"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copié' : 'Copier'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
              <p className="text-xs font-medium text-[var(--text-primary)]">
                Importer depuis un fichier Note ou Samsung Pass (.txt, .md, .csv)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.csv"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-bg)] text-xs font-medium text-[var(--accent-fg)] transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Choisir un fichier</span>
              </button>
              {importStatus && (
                <p className="mt-2.5 text-center text-xs text-[var(--text-secondary)]">
                  {importStatus}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
