import { useCallback, useEffect, useState } from 'react';
import * as api from './api';
import type { Article, Category, GuestbookEntry, Photo, TagCount } from './api';

interface FetchState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

function useFetcher<T>(fetcher: () => Promise<T>, deps: unknown[]): FetchState<T> & { refetch: () => void } {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: true, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setState((s) => ({ ...s, loading: true, error: null }));
    });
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
  }, [...deps, reloadKey]);

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  return { ...state, refetch };
}

export function useArticles(params?: { category?: Category; tag?: string }) {
  return useFetcher<Article[]>(() => api.getArticles(params), [params?.category, params?.tag]);
}

export function useArticle(slug: string | undefined) {
  return useFetcher<Article>(() => api.getArticleBySlug(slug ?? ''), [slug]);
}

export function useTags() {
  return useFetcher<TagCount[]>(() => api.getAllTags(), []);
}

export function useGuestbook() {
  return useFetcher<GuestbookEntry[]>(() => api.getGuestbookEntries(), []);
}

export function usePhotos() {
  return useFetcher<Photo[]>(() => api.getPhotos(), []);
}
