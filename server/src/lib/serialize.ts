import { publicContributorSelect } from './auth.js';

export const articleInclude = {
  tags: { include: { tag: true } },
  codeBlocks: true,
  author: { select: publicContributorSelect },
  lastEditor: { select: publicContributorSelect },
};

function serializeContributorSummary(contributor: any) {
  if (!contributor) return null;
  return {
    id: contributor.id,
    name: contributor.name,
    username: contributor.username,
    avatarUrl: contributor.avatarMediaId
      ? `/api/media/${contributor.avatarMediaId}`
      : contributor.avatarUrl ?? undefined,
    github: contributor.github,
    role: contributor.role,
  };
}

// Shape a Prisma article (with relations) into the flat shape the frontend expects.
export function serializeArticle(article: any) {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    category: article.category,
    date: article.date.toISOString().slice(0, 10),
    readingTime: article.readingTime,
    description: article.description,
    content: article.content,
    tags: article.tags?.map((t: any) => t.tag.name) ?? [],
    codeBlocks: article.codeBlocks
      ?.sort((a: any, b: any) => a.order - b.order)
      .map((cb: any) => ({ language: cb.language, code: cb.code })),
    author: serializeContributorSummary(article.author),
    lastEditor: serializeContributorSummary(article.lastEditor),
  };
}
