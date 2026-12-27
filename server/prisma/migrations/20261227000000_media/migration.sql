-- Add stored media (avatars and gallery photos) as BYTEA rows so uploads
-- persist on platforms with ephemeral filesystems.
CREATE TABLE "Media" (
    "id" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Photo" ADD COLUMN "imageId" TEXT;
CREATE UNIQUE INDEX "Photo_imageId_key" ON "Photo"("imageId");
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Contributor" ADD COLUMN "avatarMediaId" TEXT;
CREATE UNIQUE INDEX "Contributor_avatarMediaId_key" ON "Contributor"("avatarMediaId");
ALTER TABLE "Contributor" ADD CONSTRAINT "Contributor_avatarMediaId_fkey" FOREIGN KEY ("avatarMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;