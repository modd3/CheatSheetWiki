import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import LogoBlock from '../components/LogoBlock';
import ArticleListRow from '../components/ArticleListRow';
import CategoryTab from '../components/CategoryTab';
import TagBadge from '../components/TagBadge';
import ScrollReveal from '../components/ScrollReveal';
import Footer from '../components/Footer';
import { useArticles, useNotesFeed, useTags } from '../lib/hooks';
import { categories, type Article } from '../lib/api';
import { categorySlugs, normalizeCategoryParam } from '../lib/categories';
import { useSeo } from '../lib/seo';

export default function NotesPage() {
  const [params, setParams] = useSearchParams();
  const activeFilter = normalizeCategoryParam(params.get('category'));
  const activeCategory = categorySlugs[activeFilter] ?? 'all';
  const activeTag = params.get('tag') ?? '';
  const query = params.get('q') ?? '';
  const searchInputRef = useRef(query);

  // Keep searchInputRef in sync when the URL changes (back/forward, direct links).
  useEffect(() => {
    searchInputRef.current = query;
  }, [query]);

  // Keep the input value in sync from the ref so setState isn't called in an effect.
  const [searchInput, setSearchInput] = useState(searchInputRef.current);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(updates)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  // Debounce typing into the URL so filters stay linkable.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === query) return;

    const timer = window.setTimeout(() => {
      updateParams({ q: trimmed || null });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchInput, query, updateParams]);

  const { data: articles, loading, error } = useNotesFeed({
    q: query || undefined,
    category: activeCategory === 'all' ? undefined : activeCategory,
    tag: activeTag || undefined,
  });
  const { data: allArticles } = useArticles();
  const { data: tags } = useTags();

  useSeo({
    title: activeTag ? `#${activeTag} notes` : query ? `Search: ${query}` : 'Notes',
    description:
      'Browse every cheat sheet and field note by category, tag, or full-text search on cheatsheet.wiki.',
    path: '/notes',
  });

  const list = articles ?? [];

  const groupedArticles = useMemo(() => {
    const source = articles ?? [];
    return categories.reduce<Record<string, Article[]>>((acc, cat) => {
      acc[cat] = source.filter((article) => article.category === cat);
      return acc;
    }, {});
  }, [articles]);

  const totalWords =
    (allArticles ?? []).reduce((acc, article) => acc + article.content.split(/\s+/).length, 0) ?? 0;

  const setCategory = (key: string) => {
    updateParams({ category: key === 'all' ? null : key });
  };

  const toggleTag = (tag: string) => {
    updateParams({ tag: activeTag === tag ? null : tag });
  };

  const clearFilters = () => {
    searchInputRef.current = '';
    updateParams({ category: null, tag: null, q: null });
  };

  const hasFilters = Boolean(activeTag || query || activeFilter !== 'all');
  const showGrouped = activeCategory === 'all' && !query;

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-10">
          <LogoBlock />
          <h1 className="font-mono text-[22px] text-[var(--foreground)]">
            <span className="text-[var(--muted-foreground)]">$ </span>notes
          </h1>
          <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--muted-foreground)]">
            <Link to="/contribute" className="hover:text-red-500 transition-colors">
              contribute
            </Link>
            <span>&middot;</span>
            <Link to="/contributors" className="hover:text-[var(--foreground)] transition-colors">
              contributors
            </Link>
            <span>&middot;</span>
            <Link to="/" className="hover:text-[var(--foreground)] transition-colors">
              cd ~
            </Link>
          </div>
        </div>

        {error && (
          <p className="font-mono text-[13px] text-red-500 mb-6">
            failed to load articles: {error}
          </p>
        )}

        {/* Main content + sidebar */}
        <div className="flex gap-10">
          <div className="flex-1 min-w-0">
            {/* Category filter bar */}
            <div className="flex flex-wrap gap-2 mb-6">
              {Object.keys(categorySlugs).map((key) => (
                <CategoryTab
                  key={key}
                  label={key}
                  active={activeFilter === key}
                  onClick={() => setCategory(key)}
                />
              ))}
            </div>

            {/* Search bar */}
            <div className="mb-4">
              <div className="flex items-center gap-2 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)]">
                <span className="font-mono text-sm text-[var(--muted-foreground)]">{'>'}</span>
                <input
                  type="text"
                  placeholder="search notes..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="flex-1 bg-transparent font-mono text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-red-500 transition-colors"
                    aria-label="Clear search"
                  >
                    clear
                  </button>
                )}
              </div>
            </div>

            {/* Active filters */}
            {hasFilters && (
              <div className="flex flex-wrap items-center gap-2 mb-6 font-mono text-[11px] text-[var(--muted-foreground)]">
                <span>filters:</span>
                {activeTag && (
                  <TagBadge name={`#${activeTag}`} active onClick={() => toggleTag(activeTag)} />
                )}
                {query && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="px-2.5 py-1 rounded-full border border-[var(--border)] hover:border-red-500/40 hover:text-red-500 transition-colors"
                  >
                    q="{query}" &times;
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearFilters}
                  className="hover:text-red-500 transition-colors"
                >
                  clear all
                </button>
              </div>
            )}

            {loading && (
              <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading notes...</p>
            )}

            {!loading && list.length === 0 && (
              <p className="font-mono text-[13px] text-[var(--muted-foreground)]">
                no notes matched. try a different search or{' '}
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-red-500 hover:underline"
                >
                  clear filters
                </button>
                .
              </p>
            )}

            {/* Article list grouped by category */}
            {!loading && showGrouped
              ? categories.map((cat) => {
                  const catArticles = groupedArticles[cat];
                  if (!catArticles || catArticles.length === 0) return null;
                  return (
                    <ScrollReveal key={cat}>
                      <div className="mb-8">
                        <div className="flex items-center gap-3 mb-2">
                          <h2 className="font-mono text-[13px] text-[var(--muted-foreground)] bracket">
                            {cat}
                          </h2>
                          <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                            {catArticles.length}
                          </span>
                        </div>
                        <div className="border-t border-[var(--border)]">
                          {catArticles.map((article) => (
                            <ArticleListRow key={article.id} article={article} />
                          ))}
                        </div>
                      </div>
                    </ScrollReveal>
                  );
                })
              : !loading &&
                list.length > 0 && (
                  <ScrollReveal>
                    <div className="mb-2 font-mono text-[11px] text-[var(--muted-foreground)]">
                      {list.length} result{list.length === 1 ? '' : 's'}
                    </div>
                    <div className="border-t border-[var(--border)]">
                      {list.map((article) => (
                        <ArticleListRow key={article.id} article={article} />
                      ))}
                    </div>
                  </ScrollReveal>
                )}
          </div>

          {/* Right sidebar - desktop */}
          <aside className="hidden lg:block w-80 flex-shrink-0 border-l border-[var(--border)] pl-8 space-y-8">
            {/* Stats */}
            <div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-3">Stats</h3>
              <div className="space-y-1 font-mono text-[11px] text-[var(--muted-foreground)]">
                <div>
                  <span className="text-[var(--foreground)]">{allArticles?.length ?? 0}</span> articles
                </div>
                <div>
                  <span className="text-[var(--foreground)]">{totalWords.toLocaleString()}</span> words
                </div>
                <div>
                  <span className="text-[var(--foreground)]">{tags?.length ?? 0}</span> tags
                </div>
              </div>
            </div>

            {/* Filter Tags */}
            <div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-3">Filter Tags</h3>
              <div className="flex flex-wrap gap-1.5">
                {(tags ?? []).map((tag) => (
                  <TagBadge
                    key={tag.name}
                    name={tag.name}
                    count={tag.count}
                    active={activeTag === tag.name}
                    onClick={() => toggleTag(tag.name)}
                  />
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
      <Footer />
    </div>
  );
}