import { Router } from 'express';
import { prisma } from '../prisma.js';
import { guestbookCreateSchema } from '../schemas.js';
import type { GuestbookEntry } from '@prisma/client';
import { asyncHandler } from '../lib/asyncHandler.js';

const router = Router();

// GET /api/guestbook
router.get('/', asyncHandler(async (_req, res) => {
  const entries = await prisma.guestbookEntry.findMany({ orderBy: { date: 'desc' } });
  res.json(
    entries.map((e: GuestbookEntry) => ({
      id: e.id,
      author: e.author,
      message: e.message,
      date: e.date.toISOString().slice(0, 10),
    })),
  );
}));

// POST /api/guestbook - public: anyone can sign the guestbook
router.post('/', asyncHandler(async (req, res) => {
  const parsed = guestbookCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const entry = await prisma.guestbookEntry.create({ data: parsed.data });
  res.status(201).json({
    id: entry.id,
    author: entry.author,
    message: entry.message,
    date: entry.date.toISOString().slice(0, 10),
  });
}));

// DELETE /api/guestbook/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.guestbookEntry.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ error: 'Entry not found' });
  }
  await prisma.guestbookEntry.delete({ where: { id: req.params.id } });
  res.status(204).send();
}));

export default router;
