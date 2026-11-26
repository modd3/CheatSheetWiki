// Rebuild the Meilisearch index from the database.
//
// Usage:
//   npm run search:index
//
// Requires MEILISEARCH_HOST (and optionally MEILISEARCH_API_KEY /
// MEILISEARCH_INDEX) in server/.env. Without it the API still works using a
// SQLite fallback search.

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import {
  addDocuments,
  clearDocuments,
  configureIndex,
  meiliEnabled,
  toArticleDocument,
  waitForTask,
} from '../src/lib/meili.js';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (!meiliEnabled()) {
    console.error('MEILISEARCH_HOST is not set. Start Meilisearch and add it to server/.env.');
    process.exit(1);
  }

  const articles = await prisma.article.findMany({
    include: { tags: { include: { tag: true } }, codeBlocks: true },
    orderBy: { date: 'desc' },
  });
  const documents = articles.map(toArticleDocument);

  await configureIndex();

  const clearTask = await clearDocuments();
  if (clearTask) await waitForTask(clearTask);

  const addTask = await addDocuments(documents);
  if (addTask) await waitForTask(addTask);

  console.log(
    `Indexed ${documents.length} article(s) into "${process.env.MEILISEARCH_INDEX ?? 'articles'}".`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
