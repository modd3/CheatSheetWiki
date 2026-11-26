import { useState } from 'react';
import { Link } from 'react-router-dom';
import LogoBlock from '../components/LogoBlock';
import ArticleListRow from '../components/ArticleListRow';
import CategoryTab from '../components/CategoryTab';
import TagBadge from '../components/TagBadge';
import ScrollReveal from '../components/ScrollReveal';
import Footer from '../components/Footer';
import { useArticles, useTags } from '../lib/hooks';
import { categories, type Article, type Category } from '../lib/api';

const categorySlugs: Record<string, Category | 'all'> = {
  'all': 'all',
  'dev': 'software development',
  'red-team': 'red team',
  'blue-team': 'blue team',
  'bug-bounty': 'bug bounty',
  'life': 'life',
};

export default function NotesPage() {
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const { data: articles, loading, error } = useArticles();
  const { data: tags } = useTags();

  const activeCategory = categorySlugs[activeFilter] || 'all';

  const filteredArticles = (articles ?? []).filter((a) => {
    const matchesCategory = activeCategory === 'all' || a.category === activeCategory;
    const matchesSearch =
      searchQuery === '' ||
      a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const groupedArticles = categories.reduce<Record<string, Article[]>>((acc, cat) => {
    acc[cat] = filteredArticles.filter((a) => a.category === cat);
    return acc;
  }, {});

  const totalWords = (articles ?? []).reduce((acc, a) => acc + a.content.split(/\s+/).length, 0);

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-10">
          <LogoBlock />
          <h1 className="font-mono text-[22px] text-[var(--foreground)]">
            <span className="text-[var(--muted-foreground)]">$ </span>notes
          </h1>
          <Link
            to="/"
            className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
          >
            cd ~
          </Link>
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
                  onClick={() => setActiveFilter(key)}
                />
              ))}
            </div>

            {/* Search bar */}
            <div className="mb-6">
              <div className="flex items-center gap-2 px-3 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)]">
                <span className="font-mono text-sm text-[var(--muted-foreground)]">&gt;</span>
                <input
                  type="text"
                  placeholder="search notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 bg-transparent font-mono text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none"
                />
              </div>
            </div>

            {loading && (
              <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading notes...</p>
            )}

            {/* Article list grouped by category */}
            {!loading && activeCategory === 'all' ? (
              categories.map((cat) => {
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
                        {catArticles.map((a) => (
                          <ArticleListRow key={a.id} article={a} />
                        ))}
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })
            ) : !loading ? (
              <ScrollReveal>
                <div className="border-t border-[var(--border)]">
                  {filteredArticles.map((a) => (
                    <ArticleListRow key={a.id} article={a} />
                  ))}
                </div>
              </ScrollReveal>
            ) : null}
          </div>

          {/* Right sidebar - desktop */}
          <aside className="hidden lg:block w-80 flex-shrink-0 border-l border-[var(--border)] pl-8 space-y-8">
            {/* Stats */}
            <div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-3">Stats</h3>
              <div className="space-y-1 font-mono text-[11px] text-[var(--muted-foreground)]">
                <div><span className="text-[var(--foreground)]">{articles?.length ?? 0}</span> articles</div>
                <div><span className="text-[var(--foreground)]">{totalWords.toLocaleString()}</span> words</div>
              </div>
            </div>

            {/* Filter Tags */}
            <div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-3">Filter Tags</h3>
              <div className="flex flex-wrap gap-1.5">
                {(tags ?? []).slice(0, 12).map((t) => (
                  <TagBadge key={t.name} name={t.name} count={t.count} />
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
