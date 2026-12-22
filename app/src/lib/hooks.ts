import { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import type {
  Article,
  Category,
  Contributor,
  GuestbookEntry,
  Photo,
  SearchParams,
  Submission,
  TagCount,
} from './api';

interface FetchState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

function useFetcher<T>(
  fetcher: () => Promise<T>,
  deps: unknown[],
  enabled = true,
): FetchState<T> & { refetch: () => void } {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: enabled, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    fetcher()
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: null });
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ data: null, loading: false, error: err?.message ?? 'Something went wrong' });
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey, enabled]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  return { ...state, refetch };
}

export function useDebouncedValue<T>(value: T, delay = 200): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export function useArticles(params?: { category?: Category; tag?: string }) {
  return useFetcher<Article[]>(() => api.getArticles(params), [params?.category, params?.tag]);
}

export function useArticle(slug: string | undefined) {
  return useFetcher<Article>(
    () => (slug ? api.getArticleBySlug(slug) : Promise.reject(new Error('Missing article slug'))),
    [slug],
    Boolean(slug),
  );
}

/** Articles for the notes page: full-text search when `q` is present. */
export function useNotesFeed(params: { q?: string; category?: Category; tag?: string }) {
  return useFetcher<Article[]>(
    () =>
      params.q
        ? api.searchArticles({ q: params.q, category: params.category, tag: params.tag })
        : api.getArticles({ category: params.category, tag: params.tag }),
    [params.q, params.category, params.tag],
  );
}

/** Full-text search, disabled until the query is non-empty. */
export function useSearch(params: SearchParams) {
  const enabled = Boolean(params.q?.trim());
  return useFetcher<Article[]>(
    () => api.searchArticles(params),
    [params.q, params.category, params.tag, params.limit],
    enabled,
  );
}

export function useTags() {
  return useFetcher<TagCount[]>(() => api.getAllTags(), []);
}

export function useContributors() {
  return useFetcher<Contributor[]>(() => api.getContributors(), []);
}

export function useGuestbook() {
  return useFetcher<GuestbookEntry[]>(() => api.getGuestbookEntries(), []);
}

export function usePhotos() {
  return useFetcher<Photo[]>(() => api.getPhotos(), []);
}

export function useMySubmissions(enabled = true) {
  return useFetcher<Submission[]>(() => api.getMySubmissions(), [], enabled);
}

export function useAllSubmissions(enabled = true) {
  return useFetcher<Submission[]>(() => api.getAllSubmissions(), [], enabled);
}