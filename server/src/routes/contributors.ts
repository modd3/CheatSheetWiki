import { Router } from 'express';
import { prisma } from '../prisma.js';
import { asyncHandler } from '../lib/asyncHandler.js';

const router = Router();

function parseExpertise(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    // fall through to comma-separated parsing
  }
  return value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

function serializeContributor(contributor: any) {
  return {
    id: contributor.id,
    name: contributor.name,
    username: contributor.username,
    github: contributor.github,
    bio: contributor.bio,
    avatarUrl: contributor.avatarUrl ?? undefined,
    contributions: contributor.contributions,
    joined: contributor.joined.toISOString().slice(0, 10),
    expertise: parseExpertise(contributor.expertise),
  };
}

// GET /api/contributors
router.get('/', asyncHandler(async (_req, res) => {
  const contributors = await prisma.contributor.findMany({
    orderBy: [{ contributions: 'desc' }, { joined: 'asc' }],
  });
  res.json(contributors.map(serializeContributor));
}));

// GET /api/contributors/:username
router.get('/:username', asyncHandler(async (req, res) => {
  const contributor = await prisma.contributor.findUnique({
    where: { username: req.params.username },
  });

  if (!contributor) {
    return res.status(404).json({ error: 'Contributor not found' });
  }

  res.json(serializeContributor(contributor));
}));

export default router;
