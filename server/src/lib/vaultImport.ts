// Shared Obsidian frontmatter/link parsing and upsert logic used by the admin
// import endpoint. The CLI script keeps its own incremental watcher but uses
// the same conversion rules.

import { prisma } from '../prisma.js';
import { CATEGORIES } from '../schemas.js';
import { parseFrontmatter, toStringArray } from './frontmatter.js';

export interface VaultNoteFile {
  /** Relative path; used for slugs and skip rules. */
  path: string;
  content: string;
}

export interface VaultImportOptions {
  dryRun?: boolean;
  category?: string;
}

export interface VaultImportSkipped {
  path: string;
  reason: string;
}

export interface VaultImportResult {
  dryRun: boolean;
  created: number;
  updated: number;
  skipped: VaultImportSkipped[];
  imported: { slug: string; title: string; action: 'created' | 'updated' }[];
}

interface BuiltArticle {
  slug: string;
  title: string;
  category: string;
  date: Date;
  readingTime: string;
  description: string;
  content: string;
  tags: string[];
}

type BuiltOrSkipped = { ok: true; article: BuiltArticle } | { ok: false; skipReason: string };

const SKIP_DIRS = new Set([
  '.obsidian',
  '.trash',
  '.git',
  'node_modules',
  'Templates',
  'Drafts',
  'Daily Notes',
]);

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function normalizeCategory(raw: unknown): string | null {
  if (!raw) return null;
  const value = String(raw).trim().toLowerCase();
  const spaced = value.replace(/-/g, ' ');
  if ((CATEGORIES as readonly string[]).includes(spaced)) return spaced;
  if ((CATEGORIES as readonly string[]).includes(value)) return value;
  return null;
}

export function estimateReadingTime(content: string): string {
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

export function stripObsidianSyntax(markdown: string, knownSlugs: Set<string>): string {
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

export function extractInlineTags(markdown: string): { content: string; tags: string[] } {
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

function resolveDate(value: unknown, fallback: Date): Date {
  if (value) {
    const date = new Date(String(value));
    if (!Number.isNaN(date.getTime())) return date;
  }
  return fallback;
}

function shouldSkipPath(path: string): boolean {
  const normalized = path.replace(/\\/g, '/').toLowerCase();
  return normalized.split('/').some((segment) => SKIP_DIRS.has(segment));
}

export function buildArticle(
  file: VaultNoteFile,
  knownSlugs: Set<string>,
  categoryOverride?: string,
): BuiltOrSkipped {
  const { data, content: body } = parseFrontmatter(file.content);
  const title = String(data.title ?? '').trim();
  if (!title) return { ok: false, skipReason: 'missing title in frontmatter' };

  const category = categoryOverride
    ? normalizeCategory(categoryOverride)
    : normalizeCategory(data.category);
  if (!category) {
    return { ok: false, skipReason: `missing or invalid category "${String(data.category ?? '')}"` };
  }

  const filename = file.path.split('/').pop() ?? file.path;
  const slug = slugify(filename.replace(/\.md$/i, '')) || slugify(title);
  if (!slug) return { ok: false, skipReason: 'could not derive a slug' };

  const frontmatterTags = toStringArray(data.tags);
  const { content: withoutTags, tags: inlineTags } = extractInlineTags(body);
  const content = stripObsidianSyntax(withoutTags, knownSlugs);
  const tags = [...new Set([...frontmatterTags, ...inlineTags])];

  return {
    ok: true,
    article: {
      slug,
      title,
      category,
      date: resolveDate(data.date, new Date()),
      readingTime: String(data.readingTime ?? '').trim() || estimateReadingTime(content),
      description: String(data.description ?? '').trim() || firstParagraph(content),
      content,
      tags,
    },
  };
}

async function upsertArticle(article: BuiltArticle, authorId: string | null): Promise<'created' | 'updated'> {
  const existing = await prisma.article.findUnique({ where: { slug: article.slug } });

  if (existing) {
    await prisma.codeBlock.deleteMany({ where: { articleId: existing.id } });
    await prisma.articleTag.deleteMany({ where: { articleId: existing.id } });
    await prisma.article.update({
      where: { id: existing.id },
      data: {
        title: article.title,
        category: article.category,
        date: article.date,
        readingTime: article.readingTime,
        description: article.description,
        content: article.content,
        tags: {
          create: article.tags.map((name) => ({
            tag: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
      },
    });
    return 'updated';
  }

  await prisma.article.create({
    data: {
      slug: article.slug,
      title: article.title,
      category: article.category,
      date: article.date,
      readingTime: article.readingTime,
      description: article.description,
      content: article.content,
      authorId,
      tags: {
        create: article.tags.map((name) => ({
          tag: { connectOrCreate: { where: { name }, create: { name } } },
        })),
      },
    },
  });
  return 'created';
}

export async function processVaultFiles(
  files: VaultNoteFile[],
  options: VaultImportOptions = {},
): Promise<VaultImportResult> {
  const result: VaultImportResult = {
    dryRun: Boolean(options.dryRun),
    created: 0,
    updated: 0,
    skipped: [],
    imported: [],
  };

  if (files.length === 0) return result;

  const existingSlugs = new Set(
    (await prisma.article.findMany({ select: { slug: true } })).map((article) => article.slug),
  );
  const knownSlugs = new Set(existingSlugs);

  // Pre-pass so wikilinks to notes later in the same batch resolve.
  for (const file of files) {
    const { data } = parseFrontmatter(file.content);
    const title = String(data.title ?? '').trim();
    const filename = file.path.split('/').pop() ?? file.path;
    const slug = slugify(filename.replace(/\.md$/i, '')) || slugify(title);
    if (slug) knownSlugs.add(slug);
  }

  const built: { file: VaultNoteFile; article: BuiltArticle }[] = [];
  const usedSlugs = new Set<string>();

  for (const file of files) {
    if (shouldSkipPath(file.path)) {
      result.skipped.push({ path: file.path, reason: 'inside an ignored vault folder' });
      continue;
    }

    const parsed = buildArticle(file, knownSlugs, options.category);
    if (!parsed.ok) {
      result.skipped.push({ path: file.path, reason: parsed.skipReason });
      continue;
    }

    if (usedSlugs.has(parsed.article.slug)) {
      result.skipped.push({ path: file.path, reason: `duplicate slug "${parsed.article.slug}"` });
      continue;
    }
    usedSlugs.add(parsed.article.slug);
    built.push({ file, article: parsed.article });
  }

  if (result.dryRun) {
    for (const { article } of built) {
      const action = existingSlugs.has(article.slug) ? 'updated' : 'created';
      if (action === 'created') result.created += 1;
      else result.updated += 1;
      result.imported.push({ slug: article.slug, title: article.title, action });
    }
    return result;
  }

  for (const { file, article } of built) {
    try {
      const action = await upsertArticle(article, null);
      if (action === 'created') result.created += 1;
      else result.updated += 1;
      result.imported.push({ slug: article.slug, title: article.title, action });
    } catch (error) {
      result.skipped.push({
        path: file.path,
        reason: (error as Error).message || 'import failed',
      });
    }
  }

  return result;
}