import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

export function isValidAdminToken(candidate: string | undefined, expected: string): boolean {
  if (!candidate) return false;
  const provided = Buffer.from(candidate);
  const configured = Buffer.from(expected);
  return provided.length === configured.length && timingSafeEqual(provided, configured);
}

export const requireAdmin: RequestHandler = (req, res, next) => {
  const expected = process.env.API_ADMIN_TOKEN;
  const authorization = req.get('authorization') ?? '';
  const candidate = authorization.startsWith('Bearer ') ? authorization.slice(7) : undefined;

  if (expected && isValidAdminToken(candidate, expected)) {
    next();
    return;
  }
  res.status(401).json({ error: 'Admin authentication required' });
};
