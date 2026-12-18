import { Router } from 'express';
import { prisma } from '../prisma.js';
import { searchArticles } from '../lib/meili.js';
import { articleInclude, serializeArticle } from '../lib/serialize.js';
import { asyncHandler } from '../lib/asyncHandler.js';

const router = Router();

// GET /api/search?q=&category=&tag=&limit=
// Uses Meilisearch when configured, otherwise falls back to SQLite LIKE search.
router.get('/', asyncHandler(async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const category = req.query.category ? String(req.query.category) : undefined;
  const tag = req.query.tag ? String(req.query.tag) : undefined;
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50) || 50));

  if (q) {
    try {
      const hits = await searchArticles(q, { category, tag, limit });
      if (hits) return res.json(hits);
    } catch (error) {
      console.warn('Meilisearch search failed, falling back to DB:', (error as Error).message);
    }
  }

  const articles = await prisma.article.findMany({
    where: {
      ...(category ? { category } : {}),
      ...(tag ? { tags: { some: { tag: { name: tag } } } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { content: { contains: q } },
              { tags: { some: { tag: { name: { contains: q } } } } },
            ],
          }
        : {}),
    },
    include: articleInclude,
    orderBy: { date: 'desc' },
    take: limit,
  });

  res.json(articles.map(serializeArticle));
}));

export default router;
