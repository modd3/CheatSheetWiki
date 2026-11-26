import { useEffect } from 'react';

export const SITE_URL = String(import.meta.env.VITE_SITE_URL ?? 'https://cheatsheet.wiki').replace(
  /\/$/,
  '',
);

export const DEFAULT_DESCRIPTION =
  'cheatsheet.wiki — terminal-flavoured cheat sheets and field notes on software development, red teaming, blue teaming, bug bounty, and life.';

export interface SeoOptions {
  title?: string;
  description?: string;
  /** Route path, e.g. `/article/react-server-components-explained`. */
  path?: string;
  type?: 'website' | 'article' | 'profile';
  image?: string;
  publishedTime?: string;
  tags?: string[];
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function setMeta(attribute: 'name' | 'property', key: string, content: string | null): void {
  if (!content) return;

  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function setLink(rel: string, href: string | null): void {
  if (!href) return;

  let element = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', rel);
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

export function setJsonLd(data: Record<string, unknown> | Record<string, unknown>[] | null): void {
  const id = 'seo-json-ld';
  const existing = document.getElementById(id);

  if (!data) {
    existing?.remove();
    return;
  }

  const script = (existing as HTMLScriptElement | null) ?? document.createElement('script');
  script.id = id;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  if (!existing) document.head.appendChild(script);
}

/**
 * Keep document metadata in sync for the current route.
 *
 * This is a client-rendered SPA, so these tags are applied after hydration.
 * Crawlers that execute JavaScript will see them; for guaranteed previews,
 * add a prerender step at deploy time.
 */
export function useSeo(options: SeoOptions): void {
  const {
    title,
    description = DEFAULT_DESCRIPTION,
    path,
    type = 'website',
    image,
    publishedTime,
    tags,
    jsonLd,
  } = options;

  const tagsKey = tags?.join(',') ?? '';
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : '';
  const canonicalPath = path ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  const canonical = `${SITE_URL}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;
  const fullTitle = title ? `${title} · cheatsheet.wiki` : 'cheatsheet.wiki';

  useEffect(() => {
    document.title = fullTitle;
    setMeta('name', 'description', description);
    setMeta('name', 'robots', 'index,follow');
    setLink('canonical', canonical);

    setMeta('property', 'og:site_name', 'cheatsheet.wiki');
    setMeta('property', 'og:type', type);
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', canonical);
    setMeta('property', 'og:image', image ?? null);
    setMeta('property', 'article:published_time', publishedTime ?? null);
    setMeta('property', 'article:tag', tagsKey || null);

    setMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', image ?? null);

    setJsonLd(jsonLdKey ? (JSON.parse(jsonLdKey) as Record<string, unknown>) : null);
  }, [fullTitle, description, canonical, type, image, publishedTime, tagsKey, jsonLdKey]);
}
