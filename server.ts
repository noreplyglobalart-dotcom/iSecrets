import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const PRIMARY_HOST = 'isecrets.istudy.online';
const FALLBACK_HOST = 'isecrets.ai.studio';

interface RouteResolution {
  activeRoute: 'primary' | 'fallback';
  activeHost: string;
  primary: string;
  fallback: string;
  pathMatched: string | null;
}

function resolveRequestRoute(req: Request): RouteResolution {
  const forwardedHost = req.headers['x-forwarded-host'];
  const rawHost =
    (typeof forwardedHost === 'string' ? forwardedHost.split(',')[0] : '') ||
    req.headers.host ||
    '';
  const host = rawHost.trim().toLowerCase().split(':')[0];
  const reqPath = (req.path || '/').toLowerCase();

  let pathMatched: string | null = null;
  if (reqPath.startsWith('/isecrets.istudy.online')) {
    pathMatched = '/isecrets.istudy.online';
  } else if (reqPath.startsWith('/isecrets.ai.studio')) {
    pathMatched = '/isecrets.ai.studio';
  }

  const isPrimary = host === PRIMARY_HOST || pathMatched === '/isecrets.istudy.online';

  return {
    activeRoute: isPrimary ? 'primary' : 'fallback',
    activeHost: isPrimary ? PRIMARY_HOST : FALLBACK_HOST,
    primary: `https://iSecrets.istudy.online`,
    fallback: `https://iSecrets.ai.studio`,
    pathMatched,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security & PWA headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    const route = resolveRequestRoute(req);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('X-ISecrets-Route', route.activeRoute);
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, app: 'iSecrets' });
  });

  app.get('/api/routing', (req: Request, res: Response) => {
    res.status(200).json(resolveRequestRoute(req));
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Explicit alias routes for iSecrets.istudy.online & iSecrets.ai.studio in dev
    app.get(['/isecrets.istudy.online', '/isecrets.istudy.online/*', '/isecrets.ai.studio', '/isecrets.ai.studio/*'], async (req: Request, res: Response, next: NextFunction) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));

    const serveSpa = (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    };

    // Explicit dual-domain route aliases + catch-all SPA fallback
    app.get('/isecrets.istudy.online', serveSpa);
    app.get('/isecrets.istudy.online/*', serveSpa);
    app.get('/isecrets.ai.studio', serveSpa);
    app.get('/isecrets.ai.studio/*', serveSpa);
    app.get('*', serveSpa);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`iSecrets server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
