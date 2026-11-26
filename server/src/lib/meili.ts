// Dependency-free Meilisearch client built on Node's global fetch.
// When MEILISEARCH_HOST is unset every function is a no-op, so the app works
// without Meilisearch and the API falls back to a SQLite `contains` search.

const HOST = process.env.MEILISEARCH_HOST?.replace(/\/$/, '');
const API_KEY = process.env.MEILISEARCH_API_KEY ?? '';

export const MEILI_INDEX = process.env.MEILISEARCH_INDEX ?? 'articles';

export interface ArticleDocument {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  content: string;
  tags: string[];
  readingTime: string;
  date: string;
}

export function meiliEnabled(): boolean {
  return Boolean(HOST);
}

async function meiliFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!HOST) throw new Error('Meilisearch is not configured (set MEILISEARCH_HOST)');

  const res = await fetch(`${HOST}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {}),
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Meilisearch ${init.method ?? 'GET'} ${path} failed (${res.status}): ${body}`);
  }

  return res;
}

export function toArticleDocument(article: any): ArticleDocument {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    category: article.category,
    description: article.description,
    content: article.content,
    tags: article.tags?.map((t: any) => t.tag?.name ?? t.name).filter(Boolean) ?? [],
    readingTime: article.readingTime,
    date:
      article.date instanceof Date
        ? article.date.toISOString().slice(0, 10)
        : String(article.date).slice(0, 10),
  };
}

export async function ensureIndex(): Promise<void> {
  if (!HOST) return;

  try {
    await meiliFetch(`/indexes/${MEILI_INDEX}`);
    return;
  } catch {
    // Index does not exist (or the host is unreachable); try to create it.
  }

  try {
    await meiliFetch('/indexes', {
      method: 'POST',
      body: JSON.stringify({ uid: MEILI_INDEX, primaryKey: 'id' }),
    });
  } catch (error) {
    const message = (error as Error).message;
    if (!message.includes('409') && !message.toLowerCase().includes('already exists')) {
      throw error;
    }
  }
}

export async function configureIndex(): Promise<void> {
  await ensureIndex();
  await meiliFetch(`/indexes/${MEILI_INDEX}/settings`, {
    method: 'PATCH',
    body: JSON.stringify({
      searchableAttributes: ['title', 'description', 'content', 'tags'],
      filterableAttributes: ['category', 'tags'],
      sortableAttributes: ['date'],
      displayedAttributes: [
        'id',
        'slug',
        'title',
        'category',
        'description',
        'content',
        'tags',
        'readingTime',
        'date',
      ],
    }),
  });
}

export async function upsertArticleDocument(doc: ArticleDocument): Promise<void> {
  if (!HOST) return;
  try {
    await meiliFetch(`/indexes/${MEILI_INDEX}/documents?primaryKey=id`, {
      method: 'POST',
      body: JSON.stringify([doc]),
    });
  } catch (error) {
    console.warn('Meilisearch upsert failed:', (error as Error).message);
  }
}

export async function deleteArticleDocument(id: string): Promise<void> {
  if (!HOST) return;
  try {
    await meiliFetch(`/indexes/${MEILI_INDEX}/documents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (error) {
    console.warn('Meilisearch delete failed:', (error as Error).message);
  }
}

export async function clearDocuments(): Promise<number | null> {
  if (!HOST) return null;
  const res = await meiliFetch(`/indexes/${MEILI_INDEX}/documents`, { method: 'DELETE' });
  const data = (await res.json()) as { taskUid?: number };
  return data.taskUid ?? null;
}

export async function addDocuments(docs: ArticleDocument[]): Promise<number | null> {
  if (!HOST) return null;
  const res = await meiliFetch(`/indexes/${MEILI_INDEX}/documents?primaryKey=id`, {
    method: 'POST',
    body: JSON.stringify(docs),
  });
  const data = (await res.json()) as { taskUid?: number };
  return data.taskUid ?? null;
}

export async function waitForTask(taskUid: number, timeoutMs = 30_000): Promise<void> {
  const started = Date.now();

  while (Date.now() - started < timeoutMs) {
    const res = await meiliFetch(`/tasks/${taskUid}`);
    const task = (await res.json()) as { status?: string };

    if (task.status === 'succeeded') return;
    if (task.status === 'failed' || task.status === 'canceled') {
      throw new Error(`Meilisearch task ${taskUid} ${task.status}`);
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Timed out waiting for Meilisearch task ${taskUid}`);
}

export async function searchArticles(
  query: string,
  options: { category?: string; tag?: string; limit?: number } = {},
): Promise<ArticleDocument[] | null> {
  if (!HOST) return null;

  const filters: string[] = [];
  if (options.category) filters.push(`category = ${JSON.stringify(options.category)}`);
  if (options.tag) filters.push(`tags = ${JSON.stringify(options.tag)}`);

  const res = await meiliFetch(`/indexes/${MEILI_INDEX}/search`, {
    method: 'POST',
    body: JSON.stringify({
      q: query,
      limit: options.limit ?? 50,
      ...(filters.length ? { filter: filters.join(' AND ') } : {}),
    }),
  });

  const data = (await res.json()) as { hits?: ArticleDocument[] };
  return data.hits ?? [];
}
