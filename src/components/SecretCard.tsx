import type { DecryptedSecret } from '../types';

interface SecretCardProps {
  secret: DecryptedSecret;
  onSelect: (secret: DecryptedSecret) => void;
}

export function SecretCard({ secret, onSelect }: SecretCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(secret)}
      className="group flex w-full flex-col items-start rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-4 text-left transition-colors duration-150 hover:border-[var(--border-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--text-primary)]"
    >
      <span className="max-w-full truncate text-xs text-[var(--text-muted)]">
        {secret.category}
      </span>
      <span className="mt-1 max-w-full truncate text-[15px] font-medium tracking-tight text-[var(--text-primary)]">
        {secret.title}
      </span>
      <span
        aria-label="Valeur masquée"
        className="mt-2.5 max-w-full truncate font-mono text-xs tracking-[0.2em] text-[var(--text-secondary)] tabular-nums"
      >
        ••••••••••••
      </span>
    </button>
  );
}
