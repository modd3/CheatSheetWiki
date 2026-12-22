import { Router } from 'express';
import { prisma } from '../prisma.js';
import { submissionCreateSchema, submissionReviewSchema } from '../schemas.js';
import { articleInclude, serializeArticle } from '../lib/serialize.js';
import { toArticleDocument, upsertArticleDocument } from '../lib/meili.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import {
  getViewer,
  requireContributorAccount,
  requireMaintainer,
  requireViewer,
} from '../lib/auth.js';

const router = Router();

const submissionInclude = {
  author: { select: { id: true, name: true, username: true, avatarUrl: true, role: true } },
  article: { select: { slug: true, title: true } },
};

function parseJsonArray<T>(value: string): T[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function serializeSubmission(submission: any) {
  return {
    id: submission.id,
    kind: submission.kind,
    status: submission.status,
    slug: submission.slug,
    title: submission.title,
    category: submission.category,
    date: submission.date.toISOString().slice(0, 10),
    readingTime: submission.readingTime,
    description: submission.description,
    content: submission.content,
    tags: parseJsonArray<string>(submission.tags),
    codeBlocks: parseJsonArray<{ language: string; code: string }>(submission.codeBlocks),
    note: submission.note,
    reviewNote: submission.reviewNote,
    reviewedBy: submission.reviewedBy ?? null,
    reviewedAt: submission.reviewedAt ? submission.reviewedAt.toISOString() : null,
    createdAt: submission.createdAt.toISOString(),
    updatedAt: submission.updatedAt.toISOString(),
    targetSlug: submission.targetSlug ?? null,
    articleSlug: submission.article?.slug ?? submission.targetSlug ?? submission.slug,
    article: submission.article
      ? { slug: submission.article.slug, title: submission.article.title }
      : null,
    author: submission.author
      ? {
          id: submission.author.id,
          name: submission.author.name,
          username: submission.author.username,
          avatarUrl: submission.author.avatarUrl ?? null,
          role: submission.author.role,
        }
      : null,
  };
}

// POST /api/submissions — a signed-in contributor proposes a new article or an edit
router.post('/', requireContributorAccount, asyncHandler(async (req, res) => {
  const viewer = getViewer(res);
  const parsed = submissionCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const data = parsed.data;
  const rawBody = (req.body ?? {}) as Record<string, unknown>;
  let slug: string;
  let articleId: string | null = null;
  let targetSlug: string | null = null;
  let tags = data.tags;
  let codeBlocks = data.codeBlocks;

  if (data.kind === 'new') {
    if (!data.slug) {
      return res.status(400).json({ error: 'A slug is required for a new article' });
    }
    slug = data.slug;

    const existing = await prisma.article.findUnique({ where: { slug } });
    if (existing) {
      return res.status(409).json({ error: `An article with slug "${slug}" already exists` });
    }
    const pending = await prisma.submission.findFirst({
      where: { kind: 'new', status: 'pending', slug },
    });
    if (pending) {
      return res.status(409).json({ error: `A pending submission already uses the slug "${slug}"` });
    }
  } else {
    const requestedSlug = data.articleSlug ?? data.slug;
    if (!requestedSlug) {
      return res.status(400).json({ error: 'An article slug is required for an edit' });
    }

    const article = await prisma.article.findUnique({
      where: { slug: requestedSlug },
      include: { tags: { include: { tag: true } }, codeBlocks: true },
    });
    if (!article) {
      return res.status(404).json({ error: 'Article to edit was not found' });
    }

    slug = article.slug;
    articleId = article.id;
    targetSlug = article.slug;

    // Preserve existing tags / legacy code blocks when an edit omits them.
    if (rawBody.tags === undefined) {
      tags = article.tags.map((t) => t.tag.name);
    }
    if (rawBody.codeBlocks === undefined) {
      codeBlocks = article.codeBlocks
        .sort((a, b) => a.order - b.order)
        .map((cb) => ({ language: cb.language, code: cb.code }));
    }
  }

  const submission = await prisma.submission.create({
    data: {
      kind: data.kind,
      articleId,
      targetSlug,
      slug,
      title: data.title,
      category: data.category,
      date: data.date,
      readingTime: data.readingTime,
      description: data.description,
      content: data.content,
      tags: JSON.stringify(tags),
      codeBlocks: JSON.stringify(codeBlocks),
      note: data.note,
      authorId: viewer.id,
    },
    include: submissionInclude,
  });

  res.status(201).json(serializeSubmission(submission));
}));

// GET /api/submissions/mine — the signed-in contributor's submissions
router.get('/mine', requireContributorAccount, asyncHandler(async (_req, res) => {
  const viewer = getViewer(res);
  const submissions = await prisma.submission.findMany({
    where: { authorId: viewer.id },
    include: submissionInclude,
    orderBy: { createdAt: 'desc' },
  });
  res.json(submissions.map(serializeSubmission));
}));

// GET /api/submissions?status= — reviewers see the full queue
router.get('/', requireMaintainer, asyncHandler(async (req, res) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const allowedStatuses = ['pending', 'approved', 'rejected'];
  if (status && !allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'status must be pending, approved, or rejected' });
  }

  const submissions = await prisma.submission.findMany({
    where: status ? { status } : undefined,
    include: submissionInclude,
    orderBy: { createdAt: 'desc' },
  });
  res.json(submissions.map(serializeSubmission));
}));

// POST /api/submissions/:id/approve — publish a new article or apply an edit
router.post('/:id/approve', requireMaintainer, asyncHandler(async (req, res) => {
  const viewer = getViewer(res);
  const parsed = submissionReviewSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const submission = await prisma.submission.findUnique({ where: { id: req.params.id } });
  if (!submission) {
    return res.status(404).json({ error: 'Submission not found' });
  }
  if (submission.status !== 'pending') {
    return res.status(409).json({ error: `Submission is already ${submission.status}` });
  }

  if (submission.kind === 'new') {
    const existing = await prisma.article.findUnique({ where: { slug: submission.slug } });
    if (existing) {
      return res.status(409).json({ error: `An article with slug "${submission.slug}" already exists` });
    }
  }

  const tags = parseJsonArray<string>(submission.tags);
  const codeBlocks = parseJsonArray<{ language: string; code: string }>(submission.codeBlocks);

  const result = await prisma.$transaction(async (tx) => {
    let article;

    if (submission.kind === 'new') {
      article = await tx.article.create({
        data: {
          slug: submission.slug,
          title: submission.title,
          category: submission.category,
          date: submission.date,
          readingTime: submission.readingTime,
          description: submission.description,
          content: submission.content,
          authorId: submission.authorId,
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
    } else {
      const target = submission.articleId
        ? await tx.article.findUnique({ where: { id: submission.articleId } })
        : submission.targetSlug
          ? await tx.article.findUnique({ where: { slug: submission.targetSlug } })
          : null;

      if (!target) {
        throw Object.assign(new Error('Target article no longer exists'), { status: 404 });
      }

      await tx.articleTag.deleteMany({ where: { articleId: target.id } });
      await tx.codeBlock.deleteMany({ where: { articleId: target.id } });

      article = await tx.article.update({
        where: { id: target.id },
        data: {
          title: submission.title,
          category: submission.category,
          date: submission.date,
          readingTime: submission.readingTime,
          description: submission.description,
          content: submission.content,
          lastEditorId: submission.authorId,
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
    }

    const updatedSubmission = await tx.submission.update({
      where: { id: submission.id },
      data: {
        status: 'approved',
        articleId: article.id,
        reviewedBy: viewer.name,
        reviewedAt: new Date(),
        reviewNote: parsed.data.reviewNote ?? '',
      },
      include: submissionInclude,
    });

    await tx.contributor.update({
      where: { id: submission.authorId },
      data: { contributions: { increment: 1 } },
    });

    return { article, updatedSubmission };
  });

  void upsertArticleDocument(toArticleDocument(result.article));

  res.json({
    article: serializeArticle(result.article),
    submission: serializeSubmission(result.updatedSubmission),
  });
}));

// POST /api/submissions/:id/reject — decline a submission with an optional note
router.post('/:id/reject', requireMaintainer, asyncHandler(async (req, res) => {
  const viewer = getViewer(res);
  const parsed = submissionReviewSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const submission = await prisma.submission.findUnique({ where: { id: req.params.id } });
  if (!submission) {
    return res.status(404).json({ error: 'Submission not found' });
  }
  if (submission.status !== 'pending') {
    return res.status(409).json({ error: `Submission is already ${submission.status}` });
  }

  const updated = await prisma.submission.update({
    where: { id: submission.id },
    data: {
      status: 'rejected',
      reviewedBy: viewer.name,
      reviewedAt: new Date(),
      reviewNote: parsed.data.reviewNote ?? '',
    },
    include: submissionInclude,
  });

  res.json(serializeSubmission(updated));
}));

// DELETE /api/submissions/:id — a contributor withdraws their own pending submission
router.delete('/:id', requireViewer, asyncHandler(async (req, res) => {
  const viewer = getViewer(res);
  if (viewer.kind !== 'contributor') {
    return res.status(403).json({ error: 'Only the submitting contributor can withdraw a submission' });
  }

  const submission = await prisma.submission.findUnique({ where: { id: req.params.id } });
  if (!submission) {
    return res.status(404).json({ error: 'Submission not found' });
  }
  if (submission.authorId !== viewer.id) {
    return res.status(403).json({ error: 'You can only withdraw your own submissions' });
  }
  if (submission.status !== 'pending') {
    return res.status(409).json({ error: 'Only pending submissions can be withdrawn' });
  }

  await prisma.submission.delete({ where: { id: submission.id } });
  res.status(204).send();
}));

export default router;
