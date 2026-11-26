import type { Category } from './api';

/** URL slugs used by the notes page filters. */
export const categorySlugs: Record<string, Category | 'all'> = {
  all: 'all',
  dev: 'software development',
  'red-team': 'red team',
  'blue-team': 'blue team',
  'bug-bounty': 'bug bounty',
  life: 'life',
};

export const categoryToSlug: Record<Category, string> = {
  'software development': 'dev',
  'red team': 'red-team',
  'blue team': 'blue-team',
  'bug bounty': 'bug-bounty',
  life: 'life',
};

/** Accept either a URL slug (`red-team`) or a raw category (`red team`). */
export function normalizeCategoryParam(value: string | null): string {
  if (!value) return 'all';
  if (value in categorySlugs) return value;
  const match = (Object.keys(categorySlugs) as string[]).find(
    (key) => categorySlugs[key] === value,
  );
  return match ?? 'all';
}

export function categoryHref(category: Category): string {
  return `/notes?category=${encodeURIComponent(categoryToSlug[category])}`;
}
