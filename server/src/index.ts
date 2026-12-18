import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { prisma } from './prisma.js';
import adminRouter from './routes/admin.js';
import articlesRouter from './routes/articles.js';
import tagsRouter from './routes/tags.js';
import guestbookRouter from './routes/guestbook.js';
import photosRouter from './routes/photos.js';
import contributorsRouter from './routes/contributors.js';
import searchRouter from './routes/search.js';
import { requireAdmin } from './lib/adminAuth.js';
import { createRateLimit } from './lib/rateLimit.js';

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
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  if (req.method === 'POST' && req.path === '/guestbook') {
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

app.use('/api/admin', adminRouter);
app.use('/api/articles', articlesRouter);
app.use('/api/tags', tagsRouter);
app.use('/api/guestbook', createRateLimit({ limit: 5, windowMs: 60_000 }), guestbookRouter);
app.use('/api/photos', photosRouter);
app.use('/api/contributors', contributorsRouter);
app.use('/api/search', searchRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  const status =
    typeof err === 'object' && err !== null && 'status' in err && err.status === 400 ? 400 : 500;
  res.status(status).json({ error: status === 400 ? 'Invalid request body' : 'Internal server error' });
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
