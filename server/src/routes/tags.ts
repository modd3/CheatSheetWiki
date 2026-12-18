import { Router } from 'express';
import { prisma } from '../prisma.js';
import { tagCreateSchema } from '../schemas.js';
import { asyncHandler } from '../lib/asyncHandler.js';

const router = Router();

// GET /api/tags -> [{ name, count }] sorted by count desc, matches old getAllTags()
router.get('/', asyncHandler(async (_req, res) => {
  const tags = await prisma.tag.findMany({
    include: { _count: { select: { articles: true } } },
  });

  const result = tags
    .map((t: (typeof tags)[number]) => ({ name: t.name, count: t._count.articles }))
    .sort((a: { count: number }, b: { count: number }) => b.count - a.count);

  res.json(result);
}));

// POST /api/tags - create an unattached tag (rarely needed; tags are usually created via articles)
router.post('/', asyncHandler(async (req, res) => {
  const parsed = tagCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const existing = await prisma.tag.findUnique({ where: { name: parsed.data.name } });
  if (existing) {
    return res.status(409).json({ error: 'Tag already exists' });
  }

  const tag = await prisma.tag.create({ data: { name: parsed.data.name } });
  res.status(201).json(tag);
}));

// DELETE /api/tags/:name
router.delete('/:name', asyncHandler(async (req, res) => {
  const existing = await prisma.tag.findUnique({ where: { name: req.params.name } });
  if (!existing) {
    return res.status(404).json({ error: 'Tag not found' });
  }
  await prisma.tag.delete({ where: { id: existing.id } });
  res.status(204).send();
}));

export default router;
