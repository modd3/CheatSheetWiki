import { Router } from 'express';
import { requireMaintainer, getViewer } from '../lib/auth.js';

const router = Router();

router.post('/session', requireMaintainer, (_req, res) => {
  res.json({ authenticated: true, user: getViewer(res) });
});

export default router;
