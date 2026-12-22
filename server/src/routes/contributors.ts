import { Router } from 'express';
import { prisma } from '../prisma.js';
import { contributorAdminUpdateSchema } from '../schemas.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import {
  getViewer,
  publicContributorSelect,
  serializeContributor,
} from '../lib/auth.js';

const router = Router();

// GET /api/contributors
router.get('/', asyncHandler(async (_req, res) => {
  const contributors = await prisma.contributor.findMany({
    select: publicContributorSelect,
    orderBy: [{ contributions: 'desc' }, { joined: 'asc' }],
  });
  res.json(contributors.map(serializeContributor));
}));

// GET /api/contributors/:username
router.get('/:username', asyncHandler(async (req, res) => {
  const contributor = await prisma.contributor.findUnique({
    where: { username: req.params.username },
    select: publicContributorSelect,
  });

  if (!contributor) {
    return res.status(404).json({ error: 'Contributor not found' });
  }

  res.json(serializeContributor(contributor));
}));

// PATCH /api/contributors/:id — maintainers manage roles and public profiles
router.patch('/:id', asyncHandler(async (req, res) => {
  const viewer = getViewer(res);
  const parsed = contributorAdminUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  if (parsed.data.role && viewer.role !== 'admin') {
    return res.status(403).json({ error: 'Only an admin can change contributor roles' });
  }

  const existing = await prisma.contributor.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ error: 'Contributor not found' });
  }

  if (parsed.data.role && existing.username === 'admin') {
    return res.status(400).json({ error: 'The admin account keeps its role' });
  }

  const { expertise, avatarUrl, ...rest } = parsed.data;
  const contributor = await prisma.contributor.update({
    where: { id: existing.id },
    data: {
      ...rest,
      ...(expertise !== undefined ? { expertise: JSON.stringify(expertise) } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl: avatarUrl || null } : {}),
    },
    select: publicContributorSelect,
  });

  res.json(serializeContributor(contributor));
}));

export default router;
