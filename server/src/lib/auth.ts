import { timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import { prisma } from '../prisma.js';
import { createSessionToken, hashSessionToken } from './password.js';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const publicContributorSelect = {
  id: true,
  name: true,
  username: true,
  github: true,
  bio: true,
  avatarUrl: true,
  avatarMediaId: true,
  contributions: true,
  joined: true,
  expertise: true,
  role: true,
} as const;

export interface Viewer {
  kind: 'admin-token' | 'contributor';
  id: string;
  name: string;
  username: string;
  role: 'admin' | 'reviewer' | 'contributor';
  github: string;
  bio: string;
  avatarUrl?: string;
  contributions: number;
  joined: string;
  expertise: string[];
  isAdminToken: boolean;
}

export function parseExpertise(value: string): string[] {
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

export function serializeContributor(contributor: {
  id: string;
  name: string;
  username: string;
  github: string;
  bio: string;
  avatarUrl: string | null;
  avatarMediaId?: string | null;
  contributions: number;
  joined: Date;
  expertise: string;
  role: string;
}) {
  return {
    id: contributor.id,
    name: contributor.name,
    username: contributor.username,
    github: contributor.github,
    bio: contributor.bio,
    avatarUrl: contributor.avatarMediaId
      ? `/api/media/${contributor.avatarMediaId}`
      : (contributor.avatarUrl ?? undefined),
    contributions: contributor.contributions,
    joined: contributor.joined.toISOString().slice(0, 10),
    expertise: parseExpertise(contributor.expertise),
    role: contributor.role,
  };
}

export function adminViewer(): Viewer {
  return {
    kind: 'admin-token',
    id: 'admin-token',
    name: 'Maintainer',
    username: 'admin',
    role: 'admin',
    github: '',
    bio: '',
    contributions: 0,
    joined: new Date().toISOString().slice(0, 10),
    expertise: [],
    isAdminToken: true,
  };
}

export function viewerFromContributor(contributor: {
  id: string;
  name: string;
  username: string;
  github: string;
  bio: string;
  avatarUrl: string | null;
  avatarMediaId?: string | null;
  contributions: number;
  joined: Date;
  expertise: string;
  role: string;
}): Viewer {
  const role =
    contributor.role === 'admin' || contributor.role === 'reviewer' ? contributor.role : 'contributor';
  return {
    kind: 'contributor',
    id: contributor.id,
    name: contributor.name,
    username: contributor.username,
    role,
    github: contributor.github,
    bio: contributor.bio,
    avatarUrl: contributor.avatarMediaId
      ? `/api/media/${contributor.avatarMediaId}`
      : contributor.avatarUrl ?? undefined,
    contributions: contributor.contributions,
    joined: contributor.joined.toISOString().slice(0, 10),
    expertise: parseExpertise(contributor.expertise),
    isAdminToken: false,
  };
}

export function getBearerToken(req: Request): string | undefined {
  const authorization = req.get('authorization') ?? '';
  return authorization.startsWith('Bearer ') ? authorization.slice(7) : undefined;
}

export function isValidAdminToken(candidate: string | undefined, expected: string): boolean {
  if (!candidate) return false;
  const provided = Buffer.from(candidate);
  const configured = Buffer.from(expected);
  return provided.length === configured.length && timingSafeEqual(provided, configured);
}

export async function resolveViewer(req: Request): Promise<Viewer | null> {
  const token = getBearerToken(req);
  if (!token) return null;

  const expected = process.env.API_ADMIN_TOKEN;
  if (expected && isValidAdminToken(token, expected)) {
    return adminViewer();
  }

  const tokenHash = hashSessionToken(token);
  const session = await prisma.contributorSession.findUnique({
    where: { tokenHash },
    include: { contributor: true },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.contributorSession.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  return viewerFromContributor(session.contributor);
}

export async function createContributorSession(contributorId: string): Promise<string> {
  const token = createSessionToken();
  await prisma.contributorSession.create({
    data: {
      tokenHash: hashSessionToken(token),
      contributorId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  return token;
}

export async function destroyContributorSession(token: string): Promise<void> {
  await prisma.contributorSession
    .delete({ where: { tokenHash: hashSessionToken(token) } })
    .catch(() => undefined);
}

function sendUnauthorized(res: Response) {
  res.status(401).json({ error: 'Sign in with a contributor account to continue' });
}

export const requireViewer: RequestHandler = async (req, res, next) => {
  try {
    const viewer = await resolveViewer(req);
    if (!viewer) {
      sendUnauthorized(res);
      return;
    }
    (res.locals as { viewer?: Viewer }).viewer = viewer;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireContributorAccount: RequestHandler = async (req, res, next) => {
  try {
    const viewer = await resolveViewer(req);
    if (!viewer) {
      sendUnauthorized(res);
      return;
    }
    if (viewer.kind !== 'contributor') {
      res.status(400).json({ error: 'Sign in with a contributor account to do this' });
      return;
    }
    (res.locals as { viewer?: Viewer }).viewer = viewer;
    next();
  } catch (error) {
    next(error);
  }
};

export function isMaintainer(viewer: Viewer | null): boolean {
  return Boolean(viewer && (viewer.role === 'admin' || viewer.role === 'reviewer'));
}

export const requireMaintainer: RequestHandler = async (req, res, next) => {
  try {
    const viewer = await resolveViewer(req);
    if (!viewer || !isMaintainer(viewer)) {
      res.status(403).json({ error: 'Reviewer or maintainer access required' });
      return;
    }
    (res.locals as { viewer?: Viewer }).viewer = viewer;
    next();
  } catch (error) {
    next(error);
  }
};

export function getViewer(res: Response): Viewer {
  return (res.locals as { viewer?: Viewer }).viewer as Viewer;
}
