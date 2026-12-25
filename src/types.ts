export type SecretType = 'password' | 'api_key' | 'number' | 'note' | 'project';

export type AuthMethod = 'standard' | 'google' | 'apple' | 'samsung_pass';

export type PasswordSiteId =
  | 'google'
  | 'apple'
  | 'samsung_pass'
  | 'github'
  | 'render'
  | 'vercel'
  | 'stripe'
  | 'notion'
  | 'amazon'
  | 'x'
  | 'instagram'
  | 'netflix'
  | 'other';

export type ApiServiceId =
  | 'google_ai_studio'
  | 'render'
  | 'github'
  | 'resend'
  | 'brevo'
  | 'other';

export interface SecretPayload {
  type: SecretType;
  category: string;
  title: string;
  value: string;
  username?: string;
  authMethod?: AuthMethod;
  siteId?: PasswordSiteId;
  serviceId?: ApiServiceId;
  notes?: string;
}

export interface DecryptedSecret extends SecretPayload {
  id: string;
  createdAtMs: number;
  updatedAtMs: number;
  pendingSync?: boolean;
}

export interface EncryptedSecretRecord {
  id: string;
  ownerId: string;
  ciphertext: string;
  iv: string;
  keyVersion: number;
  createdAtMs: number;
  updatedAtMs: number;
  pendingSync?: boolean;
  deleted?: boolean;
}

export interface VaultMetaEnvelope {
  ownerId: string;
  kdfSalt: string;
  kdfIterations: number;
  wrappedDek: string;
  wrappedDekIv: string;
  keyVersion: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CachedUserSession {
  uid: string;
  email: string;
  displayName: string;
  provider: 'google' | 'credentials';
  usernameHash?: string;
  hasPin6?: boolean;
}

export const DEFAULT_CATEGORIES: Record<SecretType, string> = {
  password: 'Mots de passe',
  api_key: 'Clés API',
  number: 'Numéros',
  note: 'Notes',
  project: 'Projets',
};

export const PASSWORD_SITES: { id: PasswordSiteId; label: string }[] = [
  { id: 'google', label: 'Google' },
  { id: 'apple', label: 'Apple' },
  { id: 'samsung_pass', label: 'Samsung Pass' },
  { id: 'github', label: 'GitHub' },
  { id: 'render', label: 'Render' },
  { id: 'vercel', label: 'Vercel' },
  { id: 'stripe', label: 'Stripe' },
  { id: 'notion', label: 'Notion' },
  { id: 'amazon', label: 'Amazon' },
  { id: 'x', label: 'X' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'netflix', label: 'Netflix' },
  { id: 'other', label: 'Autre' },
];

export const API_SERVICES: { id: ApiServiceId; label: string; defaultEnvKey: string }[] = [
  { id: 'google_ai_studio', label: 'Google AI Studio', defaultEnvKey: 'GEMINI_API_KEY' },
  { id: 'render', label: 'Render API', defaultEnvKey: 'RENDER_API_KEY' },
  { id: 'github', label: 'GitHub API Key', defaultEnvKey: 'GITHUB_TOKEN' },
  { id: 'resend', label: 'Resend', defaultEnvKey: 'RESEND_API_KEY' },
  { id: 'brevo', label: 'Brevo', defaultEnvKey: 'BREVO_API_KEY' },
  { id: 'other', label: 'Autre', defaultEnvKey: 'API_KEY' },
];
