import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { prisma } from './prisma.js';
import adminRouter from './routes/admin.js';
import articlesRouter from './routes/articles.js';
import tagsRouter from './routes/tags.js';
import guestbookRouter from './routes/guestbook.js';
import photosRouter from './routes/photos.js';
import contributorsRouter from './routes/contributors.js';
import searchRouter from './routes/search.js';
import authRouter from './routes/auth.js';
import submissionsRouter from './routes/submissions.js';
import { requireAdmin } from './lib/adminAuth.js';
import { createRateLimit } from './lib/rateLimit.js';
import importRouter from './routes/import.js';
import mediaRouter from './routes/media.js';

const app = express();
const PORT = Number(process.env.PORT ?? 4000);
const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const ADMIN_TOKEN = process.env.API_ADMIN_TOKEN;
const ADMIN_TOKEN_PLACEHOLDER = 'replace-with-a-unique-secret-of-at-least-32-characters';

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
if (CORS_ORIGINS.length === 0) {
  throw new Error('CORS_ORIGIN must contain at least one allowed origin');
}
if (!ADMIN_TOKEN || ADMIN_TOKEN.length < 32) {
  throw new Error('API_ADMIN_TOKEN must be configured with at least 32 characters');
}
if (process.env.NODE_ENV === 'production' && ADMIN_TOKEN === ADMIN_TOKEN_PLACEHOLDER) {
  throw new Error('Replace the example API_ADMIN_TOKEN before starting in production');
}
if (process.env.NODE_ENV === 'production' && !process.env.CORS_ORIGIN) {
  throw new Error('CORS_ORIGIN must be explicitly configured in production');
}

const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer');
}
app.set('trust proxy', trustProxyHops);

app.use(cors({ origin: CORS_ORIGINS }));
app.use(express.json({ limit: '1mb' }));

// Routes that enforce their own authentication (or are intentionally public).
const SELF_AUTHENTICATED_PREFIXES = ['/auth', '/submissions', '/articles', '/photos', '/contributors'];

app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  if (req.method === 'POST' && req.path === '/guestbook') {
    next();
    return;
  }
  if (SELF_AUTHENTICATED_PREFIXES.some((prefix) => req.path.startsWith(`${prefix}`))) {
    next();
    return;
  }
  requireAdmin(req, res, next);
});

app.get('/api/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch (error) {
    next(error);
  }
});

app.use('/api/admin/import', importRouter);
app.use(
  '/api/admin',
  createRateLimit({
    limit: 10,
    windowMs: 60_000,
    message: 'Too many admin sign-in attempts. Please try again later.',
  }),
  adminRouter,
);
app.use('/api/media', mediaRouter);
app.use(
  '/api/auth',
  createRateLimit({ limit: 20, windowMs: 60_000, message: 'Too many authentication attempts. Please try again later.' }),
  authRouter,
);
app.use('/api/submissions', submissionsRouter);
app.use('/api/articles', articlesRouter);
app.use('/api/tags', tagsRouter);
app.use('/api/guestbook', createRateLimit({ limit: 5, windowMs: 60_000 }), guestbookRouter);
app.use('/api/photos', photosRouter);
app.use('/api/contributors', contributorsRouter);
app.use('/api/search', searchRouter);

// In production this process also serves the built frontend (app/dist). It is
// resolved from the repository root, where `npm start` runs.
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
const webDir = path.resolve(process.cwd(), 'app/dist');
app.use(express.static(webDir));
app.get('*', (_req, res, next) => {
  res.sendFile(path.join(webDir, 'index.html'), (err) => {
    if (err) next(err);
  });
});

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
      ? err.status
      : 500;
  const safeStatus = status >= 400 && status < 500 ? status : 500;
  const message =
    safeStatus < 500 && err instanceof Error ? err.message : 'Internal server error';
  res.status(safeStatus).json({ error: message });
});

const server = app.listen(PORT, () => {
  console.log(`cheatsheet.wiki API listening on port ${PORT}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    });
  });
}
