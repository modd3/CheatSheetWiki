import { Router } from 'express';
import { prisma } from '../prisma.js';
import { contributorAdminUpdateSchema } from '../schemas.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import {
  getViewer,
  publicContributorSelect,
  requireMaintainer,
  serializeContributor,
} from '../lib/auth.js';
import { deleteMediaIfUnused } from '../lib/mediaCleanup.js';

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

// PATCH /api/contributors/:id — maintainers manage roles and public profiles;
// role changes are restricted to admins inside the handler.
router.patch('/:id', requireMaintainer, asyncHandler(async (req, res) => {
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

  const { expertise, avatarUrl, avatarMediaId, ...rest } = parsed.data;
  const data: {
    name?: string;
    github?: string;
    bio?: string;
    expertise?: string;
    avatarUrl?: string | null;
    avatarMediaId?: string | null;
  } = { ...rest };

  if (expertise !== undefined) data.expertise = JSON.stringify(expertise);
  if (avatarUrl !== undefined) data.avatarUrl = avatarUrl || null;
  if (avatarMediaId !== undefined) {
    data.avatarMediaId = avatarMediaId;
    if (avatarMediaId === null) data.avatarUrl = avatarUrl ?? null;
    else if (avatarUrl === '') data.avatarUrl = null;
  }

  const contributor = await prisma.contributor.update({
    where: { id: existing.id },
    data,
    select: publicContributorSelect,
  });

  if (existing.avatarMediaId && existing.avatarMediaId !== contributor.avatarMediaId) {
    await deleteMediaIfUnused(existing.avatarMediaId);
  }

  res.json(serializeContributor(contributor));
}));

export default router;
