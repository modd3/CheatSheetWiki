import { Router } from 'express';
import { requireAdmin } from '../lib/adminAuth.js';

const router = Router();

router.post('/session', requireAdmin, (_req, res) => {
  res.json({ authenticated: true });
});

export default router;
