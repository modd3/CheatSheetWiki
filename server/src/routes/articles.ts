import { Router } from 'express';
import { prisma } from '../prisma.js';
import { articleCreateSchema, articleUpdateSchema } from '../schemas.js';

const router = Router();

// Shape a Prisma article (with relations) into the flat shape the frontend expects
function serializeArticle(article: any) {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    category: article.category,
    date: article.date.toISOString().slice(0, 10),
    readingTime: article.readingTime,
    description: article.description,
    content: article.content,
    tags: article.tags?.map((t: any) => t.tag.name) ?? [],
    codeBlocks: article.codeBlocks
      ?.sort((a: any, b: any) => a.order - b.order)
      .map((cb: any) => ({ language: cb.language, code: cb.code })),
  };
}

const includeRelations = {
  tags: { include: { tag: true } },
  codeBlocks: true,
};

// GET /api/articles?category=&tag=&popular=true
router.get('/', async (req, res) => {
  const { category, tag } = req.query;

  const articles = await prisma.article.findMany({
    where: {
      ...(category ? { category: String(category) } : {}),
      ...(tag ? { tags: { some: { tag: { name: String(tag) } } } } : {}),
    },
    include: includeRelations,
    orderBy: { date: 'desc' },
  });

  res.json(articles.map(serializeArticle));
});

// GET /api/articles/:slug
router.get('/:slug', async (req, res) => {
  const article = await prisma.article.findUnique({
    where: { slug: req.params.slug },
    include: includeRelations,
  });

  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }

  res.json(serializeArticle(article));
});

// POST /api/articles
router.post('/', async (req, res) => {
  const parsed = articleCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { tags, codeBlocks, ...rest } = parsed.data;

  const existing = await prisma.article.findUnique({ where: { slug: rest.slug } });
  if (existing) {
    return res.status(409).json({ error: `Article with slug "${rest.slug}" already exists` });
  }

  const article = await prisma.article.create({
    data: {
      ...rest,
      tags: {
        create: tags.map((name) => ({
          tag: { connectOrCreate: { where: { name }, create: { name } } },
        })),
      },
      codeBlocks: {
        create: codeBlocks.map((cb, order) => ({ ...cb, order })),
      },
    },
    include: includeRelations,
  });

  res.status(201).json(serializeArticle(article));
});

// PUT /api/articles/:slug
router.put('/:slug', async (req, res) => {
  const parsed = articleUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const existing = await prisma.article.findUnique({ where: { slug: req.params.slug } });
  if (!existing) {
    return res.status(404).json({ error: 'Article not found' });
  }

  const { tags, codeBlocks, ...rest } = parsed.data;

  // Replace tag/codeBlock relations if provided, otherwise leave untouched
  if (tags) {
    await prisma.articleTag.deleteMany({ where: { articleId: existing.id } });
  }
  if (codeBlocks) {
    await prisma.codeBlock.deleteMany({ where: { articleId: existing.id } });
  }

  const article = await prisma.article.update({
    where: { id: existing.id },
    data: {
      ...rest,
      ...(tags
        ? {
            tags: {
              create: tags.map((name) => ({
                tag: { connectOrCreate: { where: { name }, create: { name } } },
              })),
            },
          }
        : {}),
      ...(codeBlocks
        ? { codeBlocks: { create: codeBlocks.map((cb, order) => ({ ...cb, order })) } }
        : {}),
    },
    include: includeRelations,
  });

  res.json(serializeArticle(article));
});

// DELETE /api/articles/:slug
router.delete('/:slug', async (req, res) => {
  const existing = await prisma.article.findUnique({ where: { slug: req.params.slug } });
  if (!existing) {
    return res.status(404).json({ error: 'Article not found' });
  }
  await prisma.article.delete({ where: { id: existing.id } });
  res.status(204).send();
});

export default router;
