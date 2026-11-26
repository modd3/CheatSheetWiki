// Import Obsidian markdown notes into the cheatsheet.wiki database.
//
// Usage:
//   npm run import:obsidian -- --dir ~/vault/Publish/cheat-sheets
//   npm run import:obsidian -- --dir ~/vault/Publish --dry-run
//   npm run import:obsidian -- --dir ~/vault/Publish --watch
//
// Frontmatter keys: title (required), category, tags, readingTime, date,
// description. The filename becomes the slug unless it is empty.
//
// Notes are stored as raw markdown in Article.content and rendered by the
// frontend. Obsidian wikilinks, callouts, and inline #tags are converted.

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { readFileSync, readdirSync, statSync } from 'fs';
import { basename, join, relative, resolve } from 'path';
import { CATEGORIES } from '../src/schemas.js';
import { parseFrontmatter, toStringArray } from '../src/lib/frontmatter.js';

const prisma = new PrismaClient();

interface ImportOptions {
  dir: string;
  dryRun: boolean;
  watch: boolean;
  category?: string;
}

interface ImportedArticle {
  slug: string;
  title: string;
  category: string;
  date: Date;
  readingTime: string;
  description: string;
  content: string;
  tags: string[];
}

const SKIP_DIRS = new Set([
  '.obsidian',
  '.trash',
  '.git',
  'node_modules',
  'Templates',
  'Drafts',
  'Daily Notes',
]);

function printHelp(): void {
  console.log(`Usage: npm run import:obsidian -- --dir <path> [options]

Options:
  --dir, -d <path>    Obsidian folder or vault to import (or set OBSIDIAN_DIR)
  --category, -c <c>  Override the category for every note
  --dry-run           Show what would be imported without writing
  --watch, -w         Re-import files when they change
  --help, -h          Show this help`);
}

function parseArgs(argv: string[]): ImportOptions {
  let dir = process.env.OBSIDIAN_DIR ?? '';
  let dryRun = false;
  let watch = false;
  let category: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dir' || arg === '-d') dir = argv[++i] ?? '';
    else if (arg === '--category' || arg === '-c') category = argv[++i];
    else if (arg === '--dry-run') dryRun = true;
    else if (arg === '--watch' || arg === '-w') watch = true;
    else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    }
  }

  if (!dir) {
    printHelp();
    process.exit(1);
  }

  return { dir: resolve(dir), dryRun, watch, category };
}

function walk(dir: string): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      files.push(...walk(fullPath));
    } else if (entry.endsWith('.md')) {
      files.push(fullPath);
    }
  }

  return files;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function normalizeCategory(raw: unknown): string | null {
  if (!raw) return null;
  const value = String(raw).trim().toLowerCase();
  const spaced = value.replace(/-/g, ' ');
  if ((CATEGORIES as readonly string[]).includes(spaced)) return spaced;
  if ((CATEGORIES as readonly string[]).includes(value)) return value;
  return null;
}

function estimateReadingTime(content: string): string {
  const words = content
    .replace(/```[\s\S]*?```/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return `${Math.max(1, Math.ceil(words / 200))} min`;
}

function mapOutsideCodeFences(markdown: string, transform: (chunk: string) => string): string {
  const parts = markdown.split(/(```[\s\S]*?```)/g);
  return parts.map((part, index) => (index % 2 === 1 ? part : transform(part))).join('');
}

function stripObsidianSyntax(markdown: string, knownSlugs: Set<string>): string {
  return mapOutsideCodeFences(markdown, (chunk) => {
    let output = chunk.replace(/%%[\s\S]*?%%/g, '');

    output = output.replace(/!?\[\[([^\]]+)\]\]/g, (_match, inner: string) => {
      const [targetRaw, labelRaw] = inner.split('|');
      const [target, heading] = targetRaw.split('#');
      const label = (labelRaw ?? target).trim();
      const slug = slugify(target.trim());
      const suffix = heading ? `#${slugify(heading)}` : '';
      const href = knownSlugs.has(slug) ? `/article/${slug}${suffix}` : `#${slug}`;
      return `[${label}](${href})`;
    });

    output = output.replace(
      /^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/gim,
      (_match, kind: string, rest: string) => {
        const title = rest.trim();
        return `> **${kind.toUpperCase()}${title ? ` — ${title}` : ''}**`;
      },
    );

    return output;
  });
}

function extractInlineTags(markdown: string): { content: string; tags: string[] } {
  const tags = new Set<string>();

  const content = mapOutsideCodeFences(markdown, (chunk) => {
    const codeTokens: string[] = [];
    let output = chunk.replace(/`[^`]+`/g, (match) => {
      codeTokens.push(match);
      return `\u0000${codeTokens.length - 1}\u0000`;
    });

    output = output.replace(
      /(^|\s)#([A-Za-z][A-Za-z0-9_/-]*)/g,
      (_match, lead: string, tag: string) => {
        const normalized = tag.toLowerCase();
        tags.add(normalized);
        return `${lead}[#${tag}](/notes?tag=${encodeURIComponent(normalized)})`;
      },
    );

    return output.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => codeTokens[Number(index)]);
  });

  return { content, tags: [...tags] };
}

function firstParagraph(markdown: string): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`>#-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 160 ? `${text.slice(0, 157)}...` : text;
}

function resolveDate(value: unknown, file: string): Date {
  if (value) {
    const date = new Date(String(value));
    if (!Number.isNaN(date.getTime())) return date;
  }
  return statSync(file).mtime;
}

async function importFile(
  file: string,
  options: ImportOptions,
  knownSlugs: Set<string>,
): Promise<ImportedArticle | null> {
  const raw = readFileSync(file, 'utf-8');
  const { data, content: body } = parseFrontmatter(raw);

  const title = String(data.title ?? '').trim();
  if (!title) {
    console.warn(`skip (no title in frontmatter): ${relative(options.dir, file)}`);
    return null;
  }

  const category = normalizeCategory(options.category ?? data.category);
  if (!category) {
    console.warn(
      `skip (missing/invalid category "${String(data.category ?? '')}"): ${relative(options.dir, file)}`,
    );
    return null;
  }

  const slug = slugify(basename(file, '.md')) || slugify(title);
  if (!slug) {
    console.warn(`skip (could not derive a slug): ${relative(options.dir, file)}`);
    return null;
  }

  const frontmatterTags = toStringArray(data.tags);
  const { content: withoutTags, tags: inlineTags } = extractInlineTags(body);
  const content = stripObsidianSyntax(withoutTags, knownSlugs);
  const tags = [...new Set([...frontmatterTags, ...inlineTags])];

  const article: ImportedArticle = {
    slug,
    title,
    category,
    date: resolveDate(data.date, file),
    readingTime: String(data.readingTime ?? '').trim() || estimateReadingTime(content),
    description: String(data.description ?? '').trim() || firstParagraph(content),
    content,
    tags,
  };

  if (options.dryRun) {
    console.log(`[dry-run] ${article.slug} (${article.category}) tags=${article.tags.join(',') || '-'}`);
    return article;
  }

  const existing = await prisma.article.findUnique({ where: { slug } });

  if (existing) {
    await prisma.codeBlock.deleteMany({ where: { articleId: existing.id } });
    await prisma.articleTag.deleteMany({ where: { articleId: existing.id } });
    await prisma.article.update({
      where: { id: existing.id },
      data: {
        ...article,
        tags: {
          create: article.tags.map((name) => ({
            tag: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
      },
    });
    console.log(`updated ${article.slug}`);
  } else {
    await prisma.article.create({
      data: {
        ...article,
        tags: {
          create: article.tags.map((name) => ({
            tag: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
      },
    });
    console.log(`created ${article.slug}`);
  }

  return article;
}

async function runOnce(options: ImportOptions): Promise<void> {
  const files = walk(options.dir);
  const knownSlugs = new Set(
    (await prisma.article.findMany({ select: { slug: true } })).map((article) => article.slug),
  );

  // Pre-pass so wikilinks to notes imported later in the same run resolve.
  for (const file of files) {
    const { data } = parseFrontmatter(readFileSync(file, 'utf-8'));
    const slug = slugify(basename(file, '.md')) || slugify(String(data.title ?? ''));
    if (slug) knownSlugs.add(slug);
  }

  console.log(`Found ${files.length} markdown file(s) in ${options.dir}`);
  let imported = 0;

  for (const file of files) {
    try {
      const article = await importFile(file, options, knownSlugs);
      if (article) imported += 1;
    } catch (error) {
      console.error(`failed ${relative(options.dir, file)}:`, (error as Error).message);
    }
  }

  console.log(`${options.dryRun ? 'Would import' : 'Imported'} ${imported} article(s).`);
}

async function watchDirectory(options: ImportOptions): Promise<void> {
  const snapshot = new Map<string, number>();
  const knownSlugs = new Set(
    (await prisma.article.findMany({ select: { slug: true } })).map((article) => article.slug),
  );
  let running = false;

  const scan = async () => {
    if (running) return;
    running = true;

    try {
      for (const file of walk(options.dir)) {
        const mtime = statSync(file).mtimeMs;
        if (snapshot.get(file) === mtime) continue;
        snapshot.set(file, mtime);

        try {
          const article = await importFile(file, options, knownSlugs);
          if (article) knownSlugs.add(article.slug);
        } catch (error) {
          console.error(`failed ${relative(options.dir, file)}:`, (error as Error).message);
        }
      }
    } finally {
      running = false;
    }
  };

  await scan();
  console.log('Watching for changes... (Ctrl+C to stop)');
  const timer = setInterval(() => void scan(), 2_000);

  process.on('SIGINT', () => {
    clearInterval(timer);
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));

  if (options.watch) {
    await watchDirectory(options);
    return;
  }

  await runOnce(options);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
