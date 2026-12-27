import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma.js';
import { photoCreateSchema, photoUpdateSchema } from '../schemas.js';
import { asyncHandler } from '../lib/asyncHandler.js';
import { requireMaintainer } from '../lib/auth.js';
import { deleteMediaIfUnused } from '../lib/mediaCleanup.js';

const router = Router();

function serializePhoto(photo: {
  id: string;
  caption: string;
  color: string;
  imageId: string | null;
}) {
  return {
    id: photo.id,
    caption: photo.caption,
    color: photo.color,
    ...(photo.imageId ? { imageUrl: `/api/media/${photo.imageId}` } : {}),
  };
}

async function assertMediaExists(mediaId: string): Promise<void> {
  const media = await prisma.media.findUnique({ where: { id: mediaId }, select: { id: true } });
  if (!media) {
    throw Object.assign(new Error('Image not found'), { status: 400 });
  }
}

// GET /api/photos — public list; imageUrl is present when a real upload exists.
router.get('/', asyncHandler(async (_req, res) => {
  const photos = await prisma.photo.findMany({
    orderBy: { createdAt: 'desc' },
    select: { id: true, caption: true, color: true, imageId: true },
  });
  res.json(photos.map(serializePhoto));
}));

// POST /api/photos — maintainer-only. Provide either an
// imageId from POST /api/media/photo or a color for a plain caption tile.
router.post('/', requireMaintainer, asyncHandler(async (req, res) => {
  const parsed = photoCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  if (parsed.data.imageId) {
    await assertMediaExists(parsed.data.imageId);
  }

  const photo = await prisma.photo.create({
    data: {
      caption: parsed.data.caption,
      color: parsed.data.color ?? '#3f3f46',
      ...(parsed.data.imageId
        ? { image: { connect: { id: parsed.data.imageId } } }
        : {}),
    },
  });
  res.status(201).json(serializePhoto(photo));
}));

// PUT /api/photos/:id
router.put('/:id', requireMaintainer, asyncHandler(async (req, res) => {
  const parsed = photoUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const existing = await prisma.photo.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ error: 'Photo not found' });
  }

  const data: Prisma.PhotoUpdateInput = {};

  if (parsed.data.caption !== undefined) data.caption = parsed.data.caption;
  if (parsed.data.color !== undefined) data.color = parsed.data.color ?? '#3f3f46';
  if (parsed.data.imageId !== undefined) {
    if (parsed.data.imageId) await assertMediaExists(parsed.data.imageId);
    data.image = parsed.data.imageId
      ? { connect: { id: parsed.data.imageId } }
      : { disconnect: true };
  }

  const photo = await prisma.photo.update({
    where: { id: req.params.id },
    data,
  });
  if (existing.imageId && existing.imageId !== photo.imageId) {
    await deleteMediaIfUnused(existing.imageId);
  }
  res.json(serializePhoto(photo));
}));

// DELETE /api/photos/:id
router.delete('/:id', requireMaintainer, asyncHandler(async (req, res) => {
  const existing = await prisma.photo.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    return res.status(404).json({ error: 'Photo not found' });
  }
  await prisma.photo.delete({ where: { id: req.params.id } });
  await deleteMediaIfUnused(existing.imageId);
  res.status(204).send();
}));

export default router;