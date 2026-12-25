import type { DecryptedSecret } from '../types';
import { ApiServiceIcon, SiteIcon } from './BrandIcons';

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
      <div className="flex w-full items-center justify-between gap-2">
        <span className="max-w-full truncate text-xs text-[var(--text-muted)]">
          {secret.category}
        </span>
        {secret.type === 'password' && secret.siteId && (
          <SiteIcon
            id={secret.siteId}
            className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)]"
          />
        )}
        {secret.type === 'api_key' && secret.serviceId && (
          <ApiServiceIcon
            id={secret.serviceId}
            className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-colors group-hover:text-[var(--text-primary)]"
          />
        )}
      </div>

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
