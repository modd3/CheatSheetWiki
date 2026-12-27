import { Router } from 'express';
import { prisma } from '../prisma.js';
import { loginSchema, profileUpdateSchema, registerSchema } from '../schemas.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { deleteMediaIfUnused } from '../lib/mediaCleanup.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import {
  createContributorSession,
  destroyContributorSession,
  getBearerToken,
  getViewer,
  requireViewer,
  resolveViewer,
  serializeContributor,
  viewerFromContributor,
} from '../lib/auth.js';

const router = Router();

// POST /api/auth/register — create a contributor account
router.post('/register', asyncHandler(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { name, username, password, github, bio } = parsed.data;
  const existing = await prisma.contributor.findUnique({ where: { username } });
  if (existing) {
    return res.status(409).json({ error: 'That username is already taken' });
  }

  const contributor = await prisma.contributor.create({
    data: {
      name,
      username,
      passwordHash: hashPassword(password),
      github: github ?? '',
      bio: bio ?? '',
      role: 'contributor',
    },
  });

  const token = await createContributorSession(contributor.id);
  res.status(201).json({ token, user: viewerFromContributor(contributor) });
}));

// POST /api/auth/login — exchange contributor credentials for a session token
router.post('/login', asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const contributor = await prisma.contributor.findUnique({
    where: { username: parsed.data.username },
  });

  if (!contributor || !verifyPassword(parsed.data.password, contributor.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = await createContributorSession(contributor.id);
  res.json({ token, user: viewerFromContributor(contributor) });
}));

// POST /api/auth/logout — revoke the current contributor session
router.post('/logout', asyncHandler(async (req, res) => {
  const token = getBearerToken(req);
  if (token && token !== process.env.API_ADMIN_TOKEN) {
    await destroyContributorSession(token);
  }
  res.status(204).send();
}));

// GET /api/auth/me — resolve the current token into a viewer (admin token or contributor)
router.get('/me', requireViewer, asyncHandler(async (_req, res) => {
  res.json(getViewer(res));
}));

// PATCH /api/auth/me — a contributor edits their own public profile
router.patch('/me', requireViewer, asyncHandler(async (req, res) => {
  const viewer = getViewer(res);
  if (viewer.kind !== 'contributor') {
    return res.status(400).json({ error: 'Sign in with a contributor account to edit a profile' });
  }

  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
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

  const previousAvatar = (
    await prisma.contributor.findUnique({
      where: { id: viewer.id },
      select: { avatarMediaId: true },
    })
  )?.avatarMediaId ?? null;

  const contributor = await prisma.contributor.update({
    where: { id: viewer.id },
    data,
  });

  if (previousAvatar && previousAvatar !== contributor.avatarMediaId) {
    await deleteMediaIfUnused(previousAvatar);
  }

  res.json({ user: viewerFromContributor(contributor), contributor: serializeContributor(contributor) });
}));

// POST /api/auth/check — helper for clients that just want to validate a token
router.post('/check', asyncHandler(async (req, res) => {
  const viewer = await resolveViewer(req);
  if (!viewer) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
  res.json({ user: viewer });
}));

export default router;
