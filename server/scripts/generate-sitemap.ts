// Generate app/public/sitemap.xml from the database.
//
// Usage:
//   npm run sitemap
//
// Override the site URL with SITE_URL and the output path with SITEMAP_OUT.

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';

const prisma = new PrismaClient();
const SITE_URL = (process.env.SITE_URL ?? 'https://cheatsheet.wiki').replace(/\/$/, '');
const OUT = process.env.SITEMAP_OUT
  ? resolve(process.env.SITEMAP_OUT)
  : resolve(process.cwd(), '../app/public/sitemap.xml');

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function urlEntry(loc: string, lastmod: string, changefreq: string, priority: string): string {
  return [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    '  </url>',
  ].join('\n');
}

async function main(): Promise<void> {
  const articles = await prisma.article.findMany({
    select: { slug: true, date: true },
    orderBy: { date: 'desc' },
  });

  const today = new Date().toISOString().slice(0, 10);
  const entries = [
    urlEntry(`${SITE_URL}/`, today, 'weekly', '1.0'),
    urlEntry(`${SITE_URL}/notes`, today, 'weekly', '0.9'),
    urlEntry(`${SITE_URL}/resume`, today, 'monthly', '0.5'),
    urlEntry(`${SITE_URL}/contributors`, today, 'monthly', '0.6'),
    ...articles.map((article) =>
      urlEntry(
        `${SITE_URL}/article/${article.slug}`,
        article.date.toISOString().slice(0, 10),
        'monthly',
        '0.8',
      ),
    ),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, xml, 'utf-8');
  console.log(`Wrote ${entries.length} URLs to ${OUT}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
