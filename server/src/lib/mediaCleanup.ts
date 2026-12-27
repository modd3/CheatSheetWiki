import { prisma } from '../prisma.js';

/**
 * Delete an uploaded image only when nothing references it any more. Avatars and
 * gallery photos are unique per row, but this also protects future shared images.
 */
export async function deleteMediaIfUnused(mediaId: string | null | undefined): Promise<void> {
  if (!mediaId) return;

  const [photoUses, contributorUses] = await Promise.all([
    prisma.photo.count({ where: { imageId: mediaId } }),
    prisma.contributor.count({ where: { avatarMediaId: mediaId } }),
  ]);

  if (photoUses === 0 && contributorUses === 0) {
    await prisma.media.delete({ where: { id: mediaId } }).catch(() => undefined);
  }
}