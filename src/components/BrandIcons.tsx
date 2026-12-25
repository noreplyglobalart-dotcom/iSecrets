import {
  CreditCard,
  FileText,
  Globe,
  KeyRound,
  ShoppingBag,
  Tv,
  Triangle,
} from 'lucide-react';
import type { ApiServiceId, PasswordSiteId } from '../types';

interface IconProps {
  className?: string;
}

export function RenderIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M18.263 0C15.14 0 12.607 2.48 12.507 5.58a.435.435 0 0 1-.015.098c-.31 2.976-2.826 5.295-5.884 5.295H.25V24h12.248v-5.736a5.76 5.76 0 0 1 5.764-5.764H24V0h-5.737Z" />
    </svg>
  );
}

export function GoogleIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24Z" />
    </svg>
  );
}

export function AppleIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
    </svg>
  );
}

export function GitHubIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

export function GoogleAIStudioIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="4" />
      <path d="M8 9l3 3-3 3" />
      <path d="M13 15h3" />
    </svg>
  );
}

export function ResendIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 3h9.5c3.59 0 6.5 2.462 6.5 5.5 0 2.517-1.99 4.642-4.715 5.29L20.5 21h-4.3l-4.7-6.7H7.5V21H4V3Zm3.5 3.2v4.9h5.8c1.77 0 3.2-1.097 3.2-2.45S15.07 6.2 13.3 6.2H7.5Z" />
    </svg>
  );
}

export function BrevoIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 3h7.8c3.2 0 5.6 1.75 5.6 4.45 0 1.65-.9 3.05-2.35 3.7 2 .62 3.35 2.2 3.35 4.25 0 3.15-2.65 5.6-6.2 5.6H5V3Zm3.4 3.1v3.7h4.1c1.55 0 2.5-.8 2.5-1.85 0-1.1-.95-1.85-2.5-1.85H8.4Zm0 6.6v5.2h4.6c1.85 0 3-1.05 3-2.6 0-1.55-1.15-2.6-3-2.6H8.4Z" />
    </svg>
  );
}

export function XIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function InstagramIcon({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SiteIcon({ id, className = 'w-4 h-4' }: { id: PasswordSiteId; className?: string }) {
  switch (id) {
    case 'google':
      return <GoogleIcon className={className} />;
    case 'apple':
      return <AppleIcon className={className} />;
    case 'github':
      return <GitHubIcon className={className} />;
    case 'render':
      return <RenderIcon className={className} />;
    case 'vercel':
      return <Triangle className={className} />;
    case 'stripe':
      return <CreditCard className={className} />;
    case 'notion':
      return <FileText className={className} />;
    case 'amazon':
      return <ShoppingBag className={className} />;
    case 'x':
      return <XIcon className={className} />;
    case 'instagram':
      return <InstagramIcon className={className} />;
    case 'netflix':
      return <Tv className={className} />;
    default:
      return <Globe className={className} />;
  }
}

export function ApiServiceIcon({ id, className = 'w-4 h-4' }: { id: ApiServiceId; className?: string }) {
  switch (id) {
    case 'google_ai_studio':
      return <GoogleAIStudioIcon className={className} />;
    case 'render':
      return <RenderIcon className={className} />;
    case 'github':
      return <GitHubIcon className={className} />;
    case 'resend':
      return <ResendIcon className={className} />;
    case 'brevo':
      return <BrevoIcon className={className} />;
    default:
      return <KeyRound className={className} />;
  }
}
