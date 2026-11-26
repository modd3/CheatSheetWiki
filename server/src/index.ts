import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import articlesRouter from './routes/articles.js';
import tagsRouter from './routes/tags.js';
import guestbookRouter from './routes/guestbook.js';
import photosRouter from './routes/photos.js';
import contributorsRouter from './routes/contributors.js';
import searchRouter from './routes/search.js';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:3000';

app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/articles', articlesRouter);
app.use('/api/tags', tagsRouter);
app.use('/api/guestbook', guestbookRouter);
app.use('/api/photos', photosRouter);
app.use('/api/contributors', contributorsRouter);
app.use('/api/search', searchRouter);

// Basic error handler so unhandled route errors don't crash the process
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`cheatsheet.wiki API listening on http://localhost:${PORT}`);
});
