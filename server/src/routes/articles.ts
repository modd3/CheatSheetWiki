import { Router } from 'express';
import { prisma } from '../prisma.js';
import { articleCreateSchema, articleUpdateSchema } from '../schemas.js';
import { articleInclude, serializeArticle } from '../lib/serialize.js';
import { deleteArticleDocument, toArticleDocument, upsertArticleDocument } from '../lib/meili.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { getViewer, requireMaintainer } from '../lib/auth.js';

const router = Router();

// GET /api/articles?category=&tag=&popular=true
router.get('/', asyncHandler(async (req, res) => {
  const { category, tag } = req.query;

  const articles = await prisma.article.findMany({
    where: {
      ...(category ? { category: String(category) } : {}),
      ...(tag ? { tags: { some: { tag: { name: String(tag) } } } } : {}),
    },
    include: articleInclude,
    orderBy: { date: 'desc' },
  });

  res.json(articles.map(serializeArticle));
}));

// GET /api/articles/:slug
router.get('/:slug', asyncHandler(async (req, res) => {
  const article = await prisma.article.findUnique({
    where: { slug: req.params.slug },
    include: articleInclude,
  });

  if (!article) {
    return res.status(404).json({ error: 'Article not found' });
  }

  res.json(serializeArticle(article));
}));

// POST /api/articles — reviewers and admins publish directly; contributors submit.
router.post('/', requireMaintainer, asyncHandler(async (req, res) => {
  const parsed = articleCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { tags, codeBlocks, ...rest } = parsed.data;

  const viewer = getViewer(res);
  const authorId = viewer.kind === 'contributor' ? viewer.id : null;

  const existing = await prisma.article.findUnique({ where: { slug: rest.slug } });
  if (existing) {
    return res.status(409).json({ error: `Article with slug "${rest.slug}" already exists` });
  }

  const article = await prisma.$transaction(async (tx) => {
    const created = await tx.article.create({
      data: {
        ...rest,
        authorId,
        lastEditorId: authorId,
        tags: {
          create: tags.map((name) => ({
            tag: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
        codeBlocks: {
          create: codeBlocks.map((cb, order) => ({ ...cb, order })),
        },
      },
      include: articleInclude,
    });

    if (authorId) {
      await tx.contributor.update({
        where: { id: authorId },
        data: { contributions: { increment: 1 } },
      });
    }

    return created;
  });

  void upsertArticleDocument(toArticleDocument(article));

  res.status(201).json(serializeArticle(article));
}));

// PUT /api/articles/:slug — reviewers and admins publish directly.
router.put('/:slug', requireMaintainer, asyncHandler(async (req, res) => {
  const parsed = articleUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const existing = await prisma.article.findUnique({ where: { slug: req.params.slug } });
  if (!existing) {
    return res.status(404).json({ error: 'Article not found' });
  }

  const { tags, codeBlocks, ...rest } = parsed.data;

  const viewer = getViewer(res);
  const lastEditorId = viewer.kind === 'contributor' ? viewer.id : null;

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
      lastEditorId,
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
    include: articleInclude,
  });

  void upsertArticleDocument(toArticleDocument(article));

  res.json(serializeArticle(article));
}));

// DELETE /api/articles/:slug — reviewers and admins can remove content.
router.delete('/:slug', requireMaintainer, asyncHandler(async (req, res) => {
  const existing = await prisma.article.findUnique({ where: { slug: req.params.slug } });
  if (!existing) {
    return res.status(404).json({ error: 'Article not found' });
  }
  await prisma.article.delete({ where: { id: existing.id } });
  void deleteArticleDocument(existing.id);
  res.status(204).send();
}));

export default router;
