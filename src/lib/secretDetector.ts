import type { ApiServiceId, SecretPayload } from '../types';

export interface DetectedSecretSuggestion {
  draft: Partial<SecretPayload>;
  label: string;
}

const API_PATTERNS: { regex: RegExp; serviceId: ApiServiceId; title: string; label: string }[] = [
  {
    regex: /^AIza[0-9A-Za-z_-]{20,}$/,
    serviceId: 'google_ai_studio',
    title: 'GEMINI_API_KEY',
    label: 'Clé Google AI Studio détectée',
  },
  {
    regex: /^(ghp|gho|ghu|ghs|github_pat)_[0-9A-Za-z_]{16,}$/,
    serviceId: 'github',
    title: 'GITHUB_TOKEN',
    label: 'Clé GitHub détectée',
  },
  {
    regex: /^rnd_[0-9A-Za-z_-]{16,}$/,
    serviceId: 'render',
    title: 'RENDER_API_KEY',
    label: 'Clé Render API détectée',
  },
  {
    regex: /^re_[0-9A-Za-z_-]{16,}$/,
    serviceId: 'resend',
    title: 'RESEND_API_KEY',
    label: 'Clé Resend détectée',
  },
  {
    regex: /^xkeysib-[0-9A-Za-z_-]{16,}$/,
    serviceId: 'brevo',
    title: 'BREVO_API_KEY',
    label: 'Clé Brevo détectée',
  },
  {
    regex: /^(sk|pk)_(live|test)_[0-9A-Za-z]{16,}$|^sk-[0-9A-Za-z_-]{20,}$/,
    serviceId: 'other',
    title: 'API_SECRET_KEY',
    label: 'Clé secrète API détectée',
  },
];

export function detectSecretFromText(raw: string): DetectedSecretSuggestion | null {
  const value = raw.trim();
  if (value.length < 8) return null;

  for (const pat of API_PATTERNS) {
    if (pat.regex.test(value)) {
      return {
        label: pat.label,
        draft: {
          type: 'api_key',
          category: 'Clés API',
          serviceId: pat.serviceId,
          title: pat.title,
          value,
        },
      };
    }
  }

  return null;
}

export async function saveToBrowserCredentialManager(params: {
  id: string;
  password: string;
  name?: string;
}): Promise<boolean> {
  try {
    const win = window as unknown as {
      PasswordCredential?: new (data: { id: string; password: string; name?: string }) => Credential;
    };
    if (!win.PasswordCredential || !navigator.credentials?.store) {
      return false;
    }
    const cred = new win.PasswordCredential({
      id: params.id,
      password: params.password,
      name: params.name,
    });
    await navigator.credentials.store(cred);
    return true;
  } catch {
    return false;
  }
}
