// API base URL. Set VITE_API_URL in .env for production; defaults to local dev server.
const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

export type Category = 'software development' | 'red team' | 'blue team' | 'bug bounty' | 'life';

export const categories: Category[] = [
  'software development',
  'red team',
  'blue team',
  'bug bounty',
  'life',
];

export interface Article {
  id: string;
  slug: string;
  title: string;
  category: Category;
  date: string;
  readingTime: string;
  description: string;
  content: string;
  tags: string[];
  codeBlocks?: { language: string; code: string }[];
}

export interface ArticleInput {
  slug: string;
  title: string;
  category: Category;
  date: string;
  readingTime: string;
  description: string;
  content: string;
  tags: string[];
  codeBlocks?: { language: string; code: string }[];
}

export interface GuestbookEntry {
  id: string;
  author: string;
  message: string;
  date: string;
}

export interface Photo {
  id: string;
  caption: string;
  color: string;
}

export interface TagCount {
  name: string;
  count: number;
}

export interface Contributor {
  id: string;
  name: string;
  username: string;
  github: string;
  bio: string;
  avatarUrl?: string;
  contributions: number;
  joined: string;
  expertise: string[];
}

export interface SearchParams {
  q?: string;
  category?: Category;
  tag?: string;
  limit?: number;
}

class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });

  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error) {
        message = typeof body.error === 'string' ? body.error : JSON.stringify(body.error);
      }
    } catch {
      // response body wasn't JSON, keep default message
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json();
}

// ---- Articles ----

export function getArticles(params?: { category?: Category; tag?: string }): Promise<Article[]> {
  const search = new URLSearchParams();
  if (params?.category) search.set('category', params.category);
  if (params?.tag) search.set('tag', params.tag);
  const qs = search.toString();
  return request<Article[]>(`/articles${qs ? `?${qs}` : ''}`);
}

export function getArticleBySlug(slug: string): Promise<Article> {
  return request<Article>(`/articles/${encodeURIComponent(slug)}`);
}

export function createArticle(data: ArticleInput): Promise<Article> {
  return request<Article>('/articles', { method: 'POST', body: JSON.stringify(data) });
}

export function updateArticle(slug: string, data: Partial<ArticleInput>): Promise<Article> {
  return request<Article>(`/articles/${encodeURIComponent(slug)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deleteArticle(slug: string): Promise<void> {
  return request<void>(`/articles/${encodeURIComponent(slug)}`, { method: 'DELETE' });
}

// ---- Tags ----

export function getAllTags(): Promise<TagCount[]> {
  return request<TagCount[]>('/tags');
}

// ---- Search ----

export function searchArticles(params: SearchParams): Promise<Article[]> {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.category) search.set('category', params.category);
  if (params.tag) search.set('tag', params.tag);
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return request<Article[]>(`/search${qs ? `?${qs}` : ''}`);
}

// ---- Contributors ----

export function getContributors(): Promise<Contributor[]> {
  return request<Contributor[]>('/contributors');
}

export function getContributor(username: string): Promise<Contributor> {
  return request<Contributor>(`/contributors/${encodeURIComponent(username)}`);
}

// ---- Guestbook ----

export function getGuestbookEntries(): Promise<GuestbookEntry[]> {
  return request<GuestbookEntry[]>('/guestbook');
}

export function createGuestbookEntry(data: { author: string; message: string }): Promise<GuestbookEntry> {
  return request<GuestbookEntry>('/guestbook', { method: 'POST', body: JSON.stringify(data) });
}

export function deleteGuestbookEntry(id: string): Promise<void> {
  return request<void>(`/guestbook/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

// ---- Photos ----

export function getPhotos(): Promise<Photo[]> {
  return request<Photo[]>('/photos');
}

export function createPhoto(data: { caption: string; color: string }): Promise<Photo> {
  return request<Photo>('/photos', { method: 'POST', body: JSON.stringify(data) });
}

export function updatePhoto(id: string, data: Partial<{ caption: string; color: string }>): Promise<Photo> {
  return request<Photo>(`/photos/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
}

export function deletePhoto(id: string): Promise<void> {
  return request<void>(`/photos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export { ApiError };
