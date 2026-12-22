import type { RequestHandler } from 'express';
import { isValidAdminToken, isMaintainer, resolveViewer } from './auth.js';

export { isValidAdminToken };

/**
 * Protects content-management endpoints. Accepts either the break-glass
 * API_ADMIN_TOKEN or a signed-in contributor account with reviewer/admin role.
 */
export const requireAdmin: RequestHandler = (req, res, next) => {
  void (async () => {
    try {
      const viewer = await resolveViewer(req);
      if (viewer && isMaintainer(viewer)) {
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
