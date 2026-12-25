export interface DomainRoute {
  id: 'primary' | 'hosting' | 'fallback';
  host: string;
  origin: string;
  pathAlias: string;
  label: string;
}

export const DOMAIN_ROUTES: Record<'primary' | 'hosting' | 'fallback', DomainRoute> = {
  primary: {
    id: 'primary',
    host: 'isecrets.istudy.online',
    origin: 'https://iSecrets.istudy.online',
    pathAlias: '/isecrets.istudy.online',
    label: 'iSecrets.istudy.online',
  },
  hosting: {
    id: 'hosting',
    host: 'isecrets.web.app',
    origin: 'https://iSecrets.web.app',
    pathAlias: '/isecrets.web.app',
    label: 'iSecrets.web.app',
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
    return DOMAIN_ROUTES.hosting;
  }

  const hostname = window.location.hostname.toLowerCase();
  const pathname = window.location.pathname.toLowerCase();

  if (
    hostname === DOMAIN_ROUTES.primary.host ||
    pathname.startsWith(DOMAIN_ROUTES.primary.pathAlias)
  ) {
    return DOMAIN_ROUTES.primary;
  }

  if (
    hostname === DOMAIN_ROUTES.hosting.host ||
    hostname === 'isecrets.firebaseapp.com' ||
    pathname.startsWith(DOMAIN_ROUTES.hosting.pathAlias)
  ) {
    return DOMAIN_ROUTES.hosting;
  }

  return DOMAIN_ROUTES.fallback;
}
