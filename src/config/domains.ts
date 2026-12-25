export interface DomainRoute {
  id: 'primary' | 'fallback';
  host: string;
  origin: string;
  pathAlias: string;
  label: string;
}

export const DOMAIN_ROUTES: Record<'primary' | 'fallback', DomainRoute> = {
  primary: {
    id: 'primary',
    host: 'isecrets.istudy.online',
    origin: 'https://iSecrets.istudy.online',
    pathAlias: '/isecrets.istudy.online',
    label: 'iSecrets.istudy.online',
  },
  fallback: {
    id: 'fallback',
    host: 'isecrets.ai.studio',
    origin: 'https://iSecrets.ai.studio',
    pathAlias: '/isecrets.ai.studio',
    label: 'iSecrets.ai.studio',
  },
};

export function resolveActiveRoute(): DomainRoute {
  if (typeof window === 'undefined') {
    return DOMAIN_ROUTES.fallback;
  }

  const hostname = window.location.hostname.toLowerCase();
  const pathname = window.location.pathname.toLowerCase();

  if (
    hostname === DOMAIN_ROUTES.primary.host ||
    pathname.startsWith(DOMAIN_ROUTES.primary.pathAlias)
  ) {
    return DOMAIN_ROUTES.primary;
  }

  return DOMAIN_ROUTES.fallback;
}
