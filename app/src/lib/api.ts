// Set VITE_API_URL for a separate API host; production otherwise uses same-origin /api.
const API_BASE = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api');
const ADMIN_TOKEN_KEY = 'cheatsheet.wiki.admin-token';
const SESSION_TOKEN_KEY = 'cheatsheet.wiki.session-token';

export type Category = 'software development' | 'red team' | 'blue team' | 'bug bounty' | 'life';

export const categories: Category[] = [
  'software development',
  'red team',
  'blue team',
  'bug bounty',
  'life',
];

export type ContributorRole = 'contributor' | 'reviewer' | 'admin';

export interface ContributorSummary {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
  github?: string;
  role: ContributorRole | string;
}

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
  author?: ContributorSummary | null;
  lastEditor?: ContributorSummary | null;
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
  imageUrl?: string;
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
  role: ContributorRole | string;
}

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  github: string;
  bio: string;
  avatarUrl?: string;
  contributions: number;
  joined: string;
  expertise: string[];
  role: ContributorRole;
  kind?: 'admin-token' | 'contributor';
  isAdminToken: boolean;
}

export type SubmissionKind = 'new' | 'edit';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface SubmissionInput {
  kind: SubmissionKind;
  articleSlug?: string;
  slug?: string;
  title: string;
  category: Category;
  date: string;
  readingTime: string;
  description: string;
  content: string;
  tags: string[];
  codeBlocks?: { language: string; code: string }[];
  note?: string;
}

export interface Submission {
  id: string;
  kind: SubmissionKind;
  status: SubmissionStatus;
  slug: string;
  title: string;
  category: Category;
  date: string;
  readingTime: string;
  description: string;
  content: string;
  tags: string[];
  codeBlocks: { language: string; code: string }[];
  note: string;
  reviewNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  targetSlug: string | null;
  articleSlug: string;
  article: { slug: string; title: string } | null;
  author: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
    role: string;
  } | null;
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

function formatErrorBody(error: unknown): string | null {
  if (!error) return null;
  if (typeof error === 'string') return error;
  if (typeof error === 'object') {
    const record = error as {
      formErrors?: string[];
      fieldErrors?: Record<string, string[] | undefined>;
      message?: string;
    };
    const parts: string[] = [];
    if (Array.isArray(record.formErrors)) parts.push(...record.formErrors.filter(Boolean));
    if (record.fieldErrors) {
      for (const [field, messages] of Object.entries(record.fieldErrors)) {
        if (messages?.length) parts.push(`${field}: ${messages.join(', ')}`);
      }
    }
    if (record.message) parts.push(record.message);
    if (parts.length) return parts.join(' · ');
    return JSON.stringify(error);
  }
  return String(error);
}

export function getAdminToken(): string | null {
  return typeof window === 'undefined' ? null : window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function storeAdminToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    window.localStorage.removeItem(SESSION_TOKEN_KEY);
  } else {
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

export function getSessionToken(): string | null {
  return typeof window === 'undefined' ? null : window.localStorage.getItem(SESSION_TOKEN_KEY);
}

export function storeSessionToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } else {
    window.localStorage.removeItem(SESSION_TOKEN_KEY);
  }
}

export function getAuthToken(): string | null {
  return getAdminToken() ?? getSessionToken();
}

export function clearAuthTokens(): void {
  storeAdminToken(null);
  storeSessionToken(null);
}

async function request<T>(path: string, init?: RequestInit, token?: string | null): Promise<T> {
  const headers = new Headers(init?.headers);
  const isFormData = init?.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const authToken = token === undefined ? getAuthToken() : token;
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error) {
        message = formatErrorBody(body.error) ?? message;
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

// ---- Auth ----

export function authenticateAdmin(token: string): Promise<{ authenticated: boolean; user: AuthUser }> {
  return request<{ authenticated: boolean; user: AuthUser }>(
    '/admin/session',
    { method: 'POST' },
    token,
  );
}

export function registerContributor(data: {
  name: string;
  username: string;
  password: string;
  github?: string;
  bio?: string;
}): Promise<{ token: string; user: AuthUser }> {
  return request<{ token: string; user: AuthUser }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  }, null);
}

export function loginContributor(data: {
  username: string;
  password: string;
}): Promise<{ token: string; user: AuthUser }> {
  return request<{ token: string; user: AuthUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(data),
  }, null);
}

export function logoutContributor(token?: string | null): Promise<void> {
  return request<void>('/auth/logout', { method: 'POST' }, token);
}

export function getMe(): Promise<AuthUser> {
  return request<AuthUser>('/auth/me');
}

export function updateMe(data: {
  name?: string;
  github?: string;
  bio?: string;
  avatarUrl?: string;
  avatarMediaId?: string | null;
  expertise?: string[];
}): Promise<{ user: AuthUser; contributor: Contributor }> {
  return request<{ user: AuthUser; contributor: Contributor }>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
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

// ---- Submissions ----

export function createSubmission(data: SubmissionInput): Promise<Submission> {
  return request<Submission>('/submissions', { method: 'POST', body: JSON.stringify(data) });
}

export function getMySubmissions(): Promise<Submission[]> {
  return request<Submission[]>('/submissions/mine');
}

export function getAllSubmissions(params?: { status?: SubmissionStatus }): Promise<Submission[]> {
  const qs = params?.status ? `?status=${params.status}` : '';
  return request<Submission[]>(`/submissions${qs}`);
}

export function approveSubmission(
  id: string,
  reviewNote?: string,
): Promise<{ article: Article; submission: Submission }> {
  return request<{ article: Article; submission: Submission }>(
    `/submissions/${encodeURIComponent(id)}/approve`,
    { method: 'POST', body: JSON.stringify({ reviewNote: reviewNote ?? '' }) },
  );
}

export function rejectSubmission(id: string, reviewNote?: string): Promise<Submission> {
  return request<Submission>(`/submissions/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reviewNote: reviewNote ?? '' }),
  });
}

export function withdrawSubmission(id: string): Promise<void> {
  return request<void>(`/submissions/${encodeURIComponent(id)}`, { method: 'DELETE' });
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

export function updateContributor(
  id: string,
  data: Partial<{
    role: ContributorRole;
    name: string;
    github: string;
    bio: string;
    avatarUrl: string;
    expertise: string[];
  }>,
): Promise<Contributor> {
  return request<Contributor>(`/contributors/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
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

export function createPhoto(data: {
  caption: string;
  color?: string;
  imageId?: string | null;
}): Promise<Photo> {
  return request<Photo>('/photos', { method: 'POST', body: JSON.stringify(data) });
}

export function updatePhoto(
  id: string,
  data: Partial<{ caption: string; color: string; imageId: string | null }>,
): Promise<Photo> {
  return request<Photo>(`/photos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export function deletePhoto(id: string): Promise<void> {
  return request<void>(`/photos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export interface UploadedMedia {
  id: string;
  url: string;
  mimeType: string;
}

export async function uploadImage(
  file: File,
  path: '/api/media' | '/api/media/photo' = '/api/media',
): Promise<UploadedMedia> {
  const form = new FormData();
  form.append('image', file);
  return request<UploadedMedia>(path, { method: 'POST', body: form });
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

export function importVault(files: File[], dryRun: boolean): Promise<VaultImportResult> {
  const form = new FormData();
  const archive = files.find((file) => file.name.toLowerCase().endsWith('.zip'));
  if (archive) form.append('archive', archive);
  for (const file of files) {
    if (file !== archive) form.append('files', file);
  }
  if (dryRun) form.append('dryRun', 'true');
  return request<VaultImportResult>('/api/admin/import', { method: 'POST', body: form });
}

export { ApiError };
