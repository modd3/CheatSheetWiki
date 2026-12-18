// Set VITE_API_URL for a separate API host; production otherwise uses same-origin /api.
const API_BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api');
const ADMIN_TOKEN_KEY = 'cheatsheet.wiki.admin-token';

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

async function request<T>(path: string, init?: RequestInit, token?: string): Promise<T> {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const adminToken =
    token ??
    (typeof window !== 'undefined' ? window.sessionStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined : undefined);
  if (adminToken) headers.set('Authorization', `Bearer ${adminToken}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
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

export function getAdminToken(): string | null {
  return typeof window === 'undefined' ? null : window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function storeAdminToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  else window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

export function authenticateAdmin(token: string): Promise<{ authenticated: boolean }> {
  return request<{ authenticated: boolean }>('/admin/session', { method: 'POST' }, token);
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
