import { ImageIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { useGSAP } from '@gsap/react';
import LogoBlock from '../components/LogoBlock';
import ArticleCard from '../components/ArticleCard';
import ScrollReveal from '../components/ScrollReveal';
import TagBadge from '../components/TagBadge';
import NumberFlowStat from '../components/NumberFlowStat';
import Footer from '../components/Footer';
import HeaderWave from '../components/HeaderWave';
import { useArticles, useGuestbook, usePhotos, useTags } from '../lib/hooks';
import { createGuestbookEntry } from '../lib/api';
import type { Article, Category } from '../lib/api';
import { useSeo } from '../lib/seo';

const categoryOrder: Category[] = ['software development', 'red team', 'blue team', 'bug bounty'];

function categoryDisplayName(cat: Category): string {
  return cat === 'software development' ? 'software development' : cat;
}

function CategorySection({ category, articles }: { category: Category; articles: Article[] }) {
  const displayArticles = articles.slice(0, 5);
  // Section color palette per category
  const sectionClass: Record<Category, string> = {
    'software development': 'section-dev',
    'red team': 'section-redteam',
    'blue team': 'section-blueteam',
    'bug bounty': 'section-bugbounty',
    life: 'section-life',
  };
  // Determine card sizes for bento layout
  // Row 1: lg(60%) + md(40%), Row 2: md(40%) + lg(60%), Row 3: lg(100%)
  const cardSizes: Array<'lg' | 'md'> = ['lg', 'md', 'md', 'lg', 'lg'];

  if (articles.length === 0) return null;

  return (
    <ScrollReveal>
      <section className={`mb-10 ${sectionClass[category]}`}>
        <div className="flex items-center gap-3 mb-4">
          <h2 className="font-mono text-[13px] text-[var(--muted-foreground)] bracket">
            {categoryDisplayName(category)}
          </h2>
          <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-[var(--border)] text-[var(--muted-foreground)]">
            {articles.length} Articles
          </span>
        </div>

        {/* Bento grid */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          {/* Row 1 */}
          <div className="md:col-span-3">
            <ArticleCard article={displayArticles[0]} size={cardSizes[0]} />
          </div>
          <div className="md:col-span-2">
            {displayArticles[1] && <ArticleCard article={displayArticles[1]} size={cardSizes[1]} />}
          </div>
          {/* Row 2 */}
          <div className="md:col-span-2">
            {displayArticles[2] && <ArticleCard article={displayArticles[2]} size={cardSizes[2]} />}
          </div>
          <div className="md:col-span-3">
            {displayArticles[3] && <ArticleCard article={displayArticles[3]} size={cardSizes[3]} />}
          </div>
          {/* Row 3 - full width */}
          <div className="md:col-span-5">
            {displayArticles[4] && <ArticleCard article={displayArticles[4]} size={cardSizes[4]} />}
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}

function GuestbookForm({ onPosted }: { onPosted: () => void }) {
  const [author, setAuthor] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !message.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await createGuestbookEntry({ author: author.trim(), message: message.trim() });
      setAuthor('');
      setMessage('');
      onPosted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post entry');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2">
      <input
        type="text"
        placeholder="name"
        value={author}
        onChange={(e) => setAuthor(e.target.value)}
        maxLength={80}
        className="w-full bg-transparent border border-[var(--border)] rounded-md px-2 py-1.5 font-mono text-[11px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-red-500/50"
      />
      <textarea
        placeholder="leave a greeting or quick feedback..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={1000}
        rows={2}
        className="w-full bg-transparent border border-[var(--border)] rounded-md px-2 py-1.5 font-mono text-[11px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-red-500/50 resize-none"
      />
      {error && <p className="text-[11px] text-red-500">{error}</p>}
      <button
        type="submit"
        disabled={submitting || !author.trim() || !message.trim()}
        className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-red-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {submitting ? 'posting...' : 'sign guestbook →'}
      </button>
    </form>
  );
}

export default function HomePage() {
  const heroRef = useRef<HTMLDivElement>(null);
  const { data: articles, loading: articlesLoading, error: articlesError } = useArticles();
  const { data: tags } = useTags();
  const { data: photos } = usePhotos();
  const { data: guestbookEntries, refetch: refetchGuestbook } = useGuestbook();

  useSeo({
    title: undefined,
    description:
      'Terminal-flavoured cheat sheets and field notes on software development, red teaming, blue teaming, bug bounty, and life.',
    path: '/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'cheatsheet.wiki',
      url: 'https://cheatsheet.wiki',
    },
  });

  const totalWords = articles?.reduce((acc, a) => acc + a.content.split(/\s+/).length, 0) ?? 0;

  useGSAP(() => {
    if (!heroRef.current) return;
    // Staggered entrance after boot completes
    const onBoot = () => {
      gsap.from(heroRef.current!.children, {
        opacity: 0,
        y: 20,
        duration: 0.4,
        stagger: 0.1,
        ease: 'power2.out',
        delay: 0.1,
      });
    };
    window.addEventListener('bootcomplete', onBoot);
    // Fallback: if boot already completed
    if (document.readyState === 'complete') {
      onBoot();
    }
    return () => window.removeEventListener('bootcomplete', onBoot);
  }, { scope: heroRef });

  if (articlesError) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center px-6 text-center">
        <div>
          <p className="font-mono text-[13px] text-red-500 mb-2">failed to load articles</p>
          <p className="font-mono text-[11px] text-[var(--muted-foreground)]">{articlesError}</p>
          <p className="font-mono text-[11px] text-[var(--muted-foreground)] mt-2">
            is the API server running at the configured VITE_API_URL?
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        {/* Hero Header */}
        <div ref={heroRef} className="relative flex flex-col md:flex-row md:items-start md:justify-between gap-6 mb-12">
          <div>
            <LogoBlock />
          </div>
          {/* Avatar */}
          <div className="hidden md:flex items-center justify-center">
            <div className="w-12 h-12 rounded-full border border-[var(--border)] bg-gradient-to-br from-amber-200 to-orange-300 flex items-center justify-center overflow-hidden transition-transform duration-200 hover:scale-105 cursor-default">
              <svg viewBox="0 0 48 48" className="w-full h-full">
                <circle cx="24" cy="18" r="8" fill="#e8b89a" />
                <path d="M10 44 Q24 30 38 44" fill="#3d2817" />
                <circle cx="20" cy="17" r="1" fill="#3d2817" />
                <circle cx="28" cy="17" r="1" fill="#3d2817" />
                <path d="M21 22 Q24 24 27 22" stroke="#3d2817" strokeWidth="0.8" fill="none" />
              </svg>
            </div>
          </div>
          {/* Subtle animated wave behind the header */}
          <HeaderWave />

          {/* Metadata cluster */}
          <div className="font-mono text-[11px] text-right space-y-0.5 mx-4">
            <div>
              <span className="text-[var(--foreground)]">
                <NumberFlowStat value={articles?.length ?? 0} />
              </span>
              <span className="text-[var(--muted-foreground)]"> articles</span>
            </div>
            <div>
              <span className="text-[var(--foreground)]">
                <NumberFlowStat value={totalWords} />
              </span>
              <span className="text-[var(--muted-foreground)]"> words</span>
            </div>
            <div>
              <span className="text-[var(--muted-foreground)]">
                {articlesLoading ? 'loading...' : 'updated: a few seconds ago'}
              </span>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-end gap-2">
              <Link to="/contribute" className="hover:text-red-500 transition-colors">
                contribute
              </Link>
              <span>&middot;</span>
              <Link to="/notes" className="hover:text-red-500 transition-colors">
                notes
              </Link>
              <span>&middot;</span>
              <Link to="/contributors" className="hover:text-red-500 transition-colors">
                contributors
              </Link>
              <span>&middot;</span>
              <Link to="/resume" className="hover:text-red-500 transition-colors">
                resume
              </Link>
            </div>
          </div>
        </div>

        {/* Main content + sidebar */}
        <div className="flex gap-10">
          {/* Main content */}
          <div className="flex-1 min-w-0">
            {articlesLoading && (
              <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading articles...</p>
            )}
            {articles &&
              categoryOrder.map((cat) => (
                <CategorySection
                  key={cat}
                  category={cat}
                  articles={articles.filter((a) => a.category === cat)}
                />
              ))}
          </div>

          {/* Right sidebar - desktop only */}
          <aside className="hidden lg:block w-80 flex-shrink-0 border-l border-[var(--border)] pl-8 space-y-8">
            {/* Popular Posts (most recent, since there's no popularity metric yet) */}
            <div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-3">
                <span className="text-[var(--muted-foreground)] mr-1">*</span>Popular
              </h3>
              <ul className="space-y-2">
                {(articles ?? []).slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <Link
                      to={`/article/${a.slug}`}
                      className="block text-[13px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors duration-150 leading-snug"
                    >
                      {a.title}
                    </Link>
                    <span className="font-mono text-[11px] text-[var(--muted-foreground)] opacity-60">{a.date}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Latest Photos */}
            <div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-3">
                <span className="text-[var(--muted-foreground)] mr-1">*</span>Latest Photos
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {(photos ?? []).map((p) => (
                  <div
                    key={p.id}
                    className="aspect-square rounded-lg border border-[var(--border)] relative overflow-hidden group"
                  >
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.caption}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center gap-1 bg-[var(--border)] text-[var(--muted-foreground)]">
                        <ImageIcon size={18} />
                        <span className="font-mono text-[10px]">no image</span>
                      </div>
                    )}
                    <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                      <span className="text-[10px] text-white font-mono px-1 text-center">{p.caption}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Guestbook */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="font-mono text-[13px] text-[var(--foreground)]">
                  <span className="text-[var(--muted-foreground)] mr-1">*</span>Guestbook
                </h3>
                <Link
                  to="/contribute"
                  className="font-mono text-[10px] text-[var(--muted-foreground)] hover:text-red-500 transition-colors"
                >
                  write an article →
                </Link>
              </div>
              <p className="font-mono text-[10px] text-[var(--muted-foreground)] mb-3 leading-relaxed">
                Public greetings and quick feedback. Article submissions go through{' '}
                <Link to="/contribute" className="text-red-500 hover:underline">
                  contribute
                </Link>
                .
              </p>
              <div className="space-y-2">
                {(guestbookEntries ?? []).map((entry) => (
                  <div key={entry.id} className="text-[11px]">
                    <span className="text-[var(--foreground)] font-mono">{entry.author}</span>
                    <span className="text-[var(--muted-foreground)]"> {entry.message}</span>
                  </div>
                ))}
              </div>
              <GuestbookForm onPosted={refetchGuestbook} />
            </div>

            {/* Tags */}
            <div>
              <h3 className="font-mono text-[13px] text-[var(--foreground)] mb-3">
                <span className="text-[var(--muted-foreground)] mr-1">*</span>Tags
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {(tags ?? []).map((t) => (
                  <TagBadge
                    key={t.name}
                    name={t.name}
                    count={t.count}
                    to={`/notes?tag=${encodeURIComponent(t.name)}`}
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
