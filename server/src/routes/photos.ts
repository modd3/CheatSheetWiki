import { Router } from 'express';
import { prisma } from '../prisma.js';
import { photoCreateSchema, photoUpdateSchema } from '../schemas.js';
import type { Photo } from '@prisma/client';
import { asyncHandler } from '../lib/asyncHandler.js';

const router = Router();

// GET /api/photos
router.get('/', asyncHandler(async (_req, res) => {
  const photos = await prisma.photo.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(photos.map((p: Photo) => ({ id: p.id, caption: p.caption, color: p.color })));
}));

// POST /api/photos
router.post('/', asyncHandler(async (req, res) => {
  const parsed = photoCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const photo = await prisma.photo.create({ data: parsed.data });
  res.status(201).json({ id: photo.id, caption: photo.caption, color: photo.color });
}));

// PUT /api/photos/:id
router.put('/:id', asyncHandler(async (req, res) => {
  const parsed = photoUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const existing = await prisma.photo.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ error: 'Photo not found' });
  }
  const photo = await prisma.photo.update({ where: { id: req.params.id }, data: parsed.data });
  res.json({ id: photo.id, caption: photo.caption, color: photo.color });
}));

// DELETE /api/photos/:id
router.delete('/:id', asyncHandler(async (req, res) => {
  const existing = await prisma.photo.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ error: 'Photo not found' });
  }
  await prisma.photo.delete({ where: { id: req.params.id } });
  res.status(204).send();
}));

export default router;
