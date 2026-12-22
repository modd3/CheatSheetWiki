-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "authorId" TEXT,
ADD COLUMN     "lastEditorId" TEXT;

-- AlterTable
ALTER TABLE "Contributor" ADD COLUMN     "passwordHash" TEXT,
ADD COLUMN     "role" TEXT NOT NULL DEFAULT 'contributor';

-- CreateTable
CREATE TABLE "ContributorSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "contributorId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContributorSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Submission" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "articleId" TEXT,
    "targetSlug" TEXT,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "readingTime" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "codeBlocks" TEXT NOT NULL DEFAULT '[]',
    "note" TEXT NOT NULL DEFAULT '',
    "reviewNote" TEXT NOT NULL DEFAULT '',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Submission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContributorSession_tokenHash_key" ON "ContributorSession"("tokenHash");

-- CreateIndex
CREATE INDEX "ContributorSession_contributorId_idx" ON "ContributorSession"("contributorId");

-- CreateIndex
CREATE INDEX "Submission_status_idx" ON "Submission"("status");

-- CreateIndex
CREATE INDEX "Submission_authorId_idx" ON "Submission"("authorId");

-- CreateIndex
CREATE INDEX "Submission_articleId_idx" ON "Submission"("articleId");

-- CreateIndex
CREATE INDEX "Article_authorId_idx" ON "Article"("authorId");

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Contributor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Article" ADD CONSTRAINT "Article_lastEditorId_fkey" FOREIGN KEY ("lastEditorId") REFERENCES "Contributor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributorSession" ADD CONSTRAINT "ContributorSession_contributorId_fkey" FOREIGN KEY ("contributorId") REFERENCES "Contributor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Contributor"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Backfill legacy content: assign existing articles to the primary contributor and
-- give that profile the admin role (seeded/founder accounts have no password until one is set).
UPDATE "Contributor"
SET "role" = 'admin'
WHERE "id" = (
    SELECT "id" FROM "Contributor" ORDER BY "contributions" DESC, "joined" ASC LIMIT 1
  )
  AND NOT EXISTS (SELECT 1 FROM "Contributor" WHERE "role" IN ('admin', 'reviewer'));

UPDATE "Article"
SET "authorId" = (
    SELECT "id" FROM "Contributor" ORDER BY "contributions" DESC, "joined" ASC LIMIT 1
  )
WHERE "authorId" IS NULL;
