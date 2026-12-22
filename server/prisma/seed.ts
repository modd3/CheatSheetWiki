import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const prisma = new PrismaClient();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface SeedArticle {
  id: string;
  slug: string;
  title: string;
  category: string;
  date: string;
  readingTime: string;
  description: string;
  content: string;
  tags: string[];
  codeBlocks?: { language: string; code: string }[];
}

interface SeedContributor {
  name: string;
  username: string;
  github: string;
  bio: string;
  avatarUrl?: string;
  contributions: number;
  joined: string;
  expertise?: string[];
  role?: string;
}

interface SeedData {
  articles: SeedArticle[];
  guestbookEntries: { author: string; message: string; date: string }[];
  photos: { id: string; caption: string; color: string }[];
}

async function main() {
  const raw = readFileSync(path.join(__dirname, 'seed-data.json'), 'utf-8');
  const data: SeedData = JSON.parse(raw);

  const contributorsRaw = readFileSync(path.join(__dirname, 'contributors.json'), 'utf-8');
  const contributors: SeedContributor[] = JSON.parse(contributorsRaw);

  console.log(
    `Seeding ${data.articles.length} articles, ${contributors.length} contributors, ` +
      `${data.guestbookEntries.length} guestbook entries, ${data.photos.length} photos...`,
  );

  // Clear existing data (idempotent re-seeding)
  await prisma.contributorSession.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.codeBlock.deleteMany();
  await prisma.articleTag.deleteMany();
  await prisma.article.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.guestbookEntry.deleteMany();
  await prisma.photo.deleteMany();
  await prisma.contributor.deleteMany();

  let founderId: string | undefined;

  for (const contributor of contributors) {
    const created = await prisma.contributor.create({
      data: {
        name: contributor.name,
        username: contributor.username,
        github: contributor.github,
        bio: contributor.bio,
        avatarUrl: contributor.avatarUrl,
        contributions: contributor.contributions,
        joined: new Date(contributor.joined),
        expertise: JSON.stringify(contributor.expertise ?? []),
        role: contributor.role ?? (contributor.username === 'founder' ? 'admin' : 'contributor'),
      },
    });
    if (contributor.username === 'founder' || !founderId) founderId = created.id;
  }

  for (const article of data.articles) {
    await prisma.article.create({
      data: {
        slug: article.slug,
        title: article.title,
        category: article.category,
        date: new Date(article.date),
        readingTime: article.readingTime,
        description: article.description,
        content: article.content,
        authorId: founderId,
        tags: {
          create: article.tags.map((tagName) => ({
            tag: {
              connectOrCreate: {
                where: { name: tagName },
                create: { name: tagName },
              },
            },
          })),
        },
        codeBlocks: article.codeBlocks
          ? {
              create: article.codeBlocks.map((cb, index) => ({
                language: cb.language,
                code: cb.code,
                order: index,
              })),
            }
          : undefined,
      },
    });
  }

  for (const entry of data.guestbookEntries) {
    await prisma.guestbookEntry.create({
      data: {
        author: entry.author,
        message: entry.message,
        date: new Date(entry.date),
      },
    });
  }

  for (const photo of data.photos) {
    await prisma.photo.create({
      data: {
        caption: photo.caption,
        color: photo.color,
      },
    });
  }

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
