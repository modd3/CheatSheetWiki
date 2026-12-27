import type { RequestHandler } from 'express';
import { isValidAdminToken, resolveViewer } from './auth.js';

export { isValidAdminToken };

/**
 * Protects administrator-only endpoints. Accepts either the break-glass
 * API_ADMIN_TOKEN or a signed-in contributor account with the admin role.
 * Reviewers are handled by requireMaintainer for content operations.
 */
export const requireAdmin: RequestHandler = (req, res, next) => {
  void (async () => {
    try {
      const viewer = await resolveViewer(req);
      if (viewer && (viewer.isAdminToken || viewer.role === 'admin')) {
        res.locals.viewer = viewer;
        next();
        return;
      }
      res.status(401).json({ error: 'Admin authentication required' });
    } catch (error) {
      next(error);
    }
  })();
};
