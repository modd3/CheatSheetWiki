import { useRef, useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ChevronLeft, ChevronRight, PenLine } from 'lucide-react';
import LogoBlock from '../components/LogoBlock';
import ThemeToggle from '../components/ThemeToggle';
import HeaderWave from '../components/HeaderWave';
import TagBadge from '../components/TagBadge';
import { useArticle, useArticles } from '../lib/hooks';
import { renderCodeBlock, renderMarkdown } from '../lib/markdown';
import { useSeo, SITE_URL } from '../lib/seo';
import { categoryHref } from '../lib/categories';

gsap.registerPlugin(ScrollTrigger);

function ReadingProgressBar() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId: number;
    const onScroll = () => {
      rafId = requestAnimationFrame(() => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (docHeight > 0) {
          setProgress((scrollTop / docHeight) * 100);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div className="fixed top-0 left-0 right-0 h-[2px] z-50 bg-transparent">
      <div
        className="h-full bg-red-500 transition-none"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

export default function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: article, loading, error } = useArticle(slug);
  // Fetched once for prev/next navigation; cheap since the list endpoint is already used elsewhere.
  const { data: allArticles } = useArticles();
  const articleRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState('');
  const [tocCollapsed, setTocCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  const rendered = useMemo(() => renderMarkdown(article?.content ?? ''), [article?.content]);
  const sections = useMemo(
    () => rendered.headings.filter((heading) => heading.level === 2),
    [rendered],
  );
  const bodyHtml = useMemo(() => {
    const legacy = (article?.codeBlocks ?? [])
      .map((block) => renderCodeBlock(block.language, block.code))
      .join('\n');
    return `${rendered.html}\n${legacy}`;
  }, [rendered, article?.codeBlocks]);

  useSeo({
    title: article?.title,
    description: article?.description,
    path: article ? `/article/${article.slug}` : undefined,
    type: 'article',
    publishedTime: article?.date,
    tags: article?.tags,
    jsonLd: article
      ? {
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: article.title,
          description: article.description,
          datePublished: article.date,
          dateModified: article.date,
          keywords: article.tags.join(', '),
          author: article.author
            ? { '@type': 'Person', name: article.author.name, url: `${SITE_URL}/contributors` }
            : { '@type': 'Organization', name: 'cheatsheet.wiki' },
          publisher: { '@type': 'Organization', name: 'cheatsheet.wiki' },
          mainEntityOfPage: `${SITE_URL}/article/${article.slug}`,
        }
      : undefined,
  });

  // Get prev/next articles
  const currentIndex = (allArticles ?? []).findIndex((a) => a.slug === slug);
  const prevArticle = currentIndex > 0 ? allArticles![currentIndex - 1] : null;
  const nextArticle =
    allArticles && currentIndex >= 0 && currentIndex < allArticles.length - 1
      ? allArticles[currentIndex + 1]
      : null;

  // ScrollTrigger for TOC active section
  useGSAP(
    () => {
      if (!articleRef.current || sections.length === 0) return;

      const triggers: ScrollTrigger[] = [];
      const headingElements = articleRef.current.querySelectorAll<HTMLElement>('h2[id]');

      headingElements.forEach((el) => {
        triggers.push(
          ScrollTrigger.create({
            trigger: el,
            start: 'top 30%',
            end: 'bottom 30%',
            onEnter: () => setActiveSection(el.id),
            onEnterBack: () => setActiveSection(el.id),
          }),
        );
      });

      return () => {
        triggers.forEach((trigger) => trigger.kill());
      };
    },
    { scope: articleRef, dependencies: [sections] },
  );

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const shareOnX = () => {
    if (!article) return;
    const url = window.location.href;
    const text = `${article.title} · cheatsheet.wiki`;
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading...</p>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center">
        <div className="text-center">
          <h1 className="font-mono text-[22px] text-[var(--foreground)] mb-2">404</h1>
          <p className="text-[var(--muted-foreground)] mb-4">Article not found</p>
          <Link to="/" className="text-red-500 hover:underline font-mono text-sm">
            cd ~
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh]">
      <ReadingProgressBar />

      {/* Header */}
      <div className="max-w-[1000px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        <div className="relative flex items-center justify-between mb-8">
          <LogoBlock />
          <div className="flex items-center gap-4">
            <Link
              to="/contribute"
              className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-red-500 transition-colors"
            >
              contribute
            </Link>
            <Link
              to="/notes"
              className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
            >
              cd ~/notes
            </Link>
            <ThemeToggle />
          </div>
          <HeaderWave />
        </div>
      </div>

      <div className="max-w-[1000px] mx-auto px-6 md:px-10 lg:px-20 pb-20">
        <div className="flex gap-8">
          {/* Sidebar TOC - desktop */}
          <aside className="hidden lg:block w-48 flex-shrink-0">
            <div className="sticky top-20">
              <div className="flex items-center justify-between mb-4">
                <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                  {tocCollapsed ? '...' : 'Sections'}
                </span>
                <button
                  onClick={() => setTocCollapsed(!tocCollapsed)}
                  className="font-mono text-[11px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                >
                  {tocCollapsed ? '+' : '^'}
                </button>
              </div>
              {!tocCollapsed && (
                <nav className="space-y-1">
                  {sections.map((section) => (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(section.id)?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`block font-mono text-[11px] py-1 transition-colors duration-100 ${
                        activeSection === section.id
                          ? 'text-red-500 border-l-2 border-red-500 pl-2'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] pl-2.5'
                      }`}
                    >
                      <span className="text-[var(--muted-foreground)]">$ </span>
                      {section.text}
                    </a>
                  ))}
                </nav>
              )}
            </div>
          </aside>

          {/* Article content */}
          <article ref={articleRef} className="flex-1 min-w-0 max-w-[720px]">
            {/* Article header */}
            <header className="mb-8">
              <Link
                to={categoryHref(article.category)}
                className="font-mono text-[13px] text-[var(--muted-foreground)] bracket hover:text-red-500 transition-colors"
              >
                {article.category}
              </Link>
              <h1 className="font-mono text-[22px] text-[var(--heading)] mt-3 leading-tight">
                {article.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-3 font-mono text-[11px] text-[var(--muted-foreground)]">
                <span>{article.date}</span>
                <span>&middot;</span>
                <span>{article.readingTime}</span>
                <span>&middot;</span>
                {article.author ? (
                  <Link
                    to="/contributors"
                    className="hover:text-red-500 transition-colors"
                  >
                    by {article.author.name}
                  </Link>
                ) : (
                  <span>cheatsheet.wiki</span>
                )}
                {article.lastEditor && article.lastEditor.id !== article.author?.id && (
                  <>
                    <span>&middot;</span>
                    <span>edited by {article.lastEditor.name}</span>
                  </>
                )}
              </div>
              <p className="text-[13px] text-[var(--muted-foreground)] mt-3 leading-relaxed">
                {article.description}
              </p>
            </header>

            {/* Article body */}
            <div className="prose-custom" dangerouslySetInnerHTML={{ __html: bodyHtml }} />

            {/* Article footer */}
            <footer className="mt-12 pt-6 border-t border-[var(--border)]">
              {/* Tags */}
              <div className="flex flex-wrap gap-2 mb-6">
                {article.tags.map((tag) => (
                  <TagBadge
                    key={tag}
                    name={tag}
                    to={`/notes?tag=${encodeURIComponent(tag)}`}
                  />
                ))}
              </div>

              {/* Share */}
              <div className="flex items-center gap-4 mb-8">
                <button
                  type="button"
                  onClick={shareOnX}
                  className="font-mono text-[11px] text-[var(--muted-foreground)] cursor-pointer hover:text-red-500 transition-colors"
                >
                  share on x
                </button>
                <button
                  type="button"
                  onClick={copyLink}
                  className="font-mono text-[11px] text-[var(--muted-foreground)] cursor-pointer hover:text-red-500 transition-colors"
                >
                  {copied ? 'copied ✓' : 'copy link'}
                </button>
              </div>

              {/* Contribution callout */}
              <div className="panel-soft p-4 mb-8 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[12px] text-[var(--foreground)]">
                    found a mistake or have a better example?
                  </p>
                  <p className="text-[12px] text-[var(--muted-foreground)] mt-1">
                    Submit a correction for review. Approved edits update this note and credit you.
                  </p>
                </div>
                <Link
                  to={`/contribute/edit/${article.slug}`}
                  className="btn flex-shrink-0"
                >
                  <PenLine size={12} /> suggest an edit
                </Link>
              </div>

              {/* Prev/Next navigation */}
              <div className="grid grid-cols-2 gap-4">
                {prevArticle ? (
                  <Link to={`/article/${prevArticle.slug}`} className="group">
                    <span className="font-mono text-[11px] text-[var(--muted-foreground)] flex items-center gap-1">
                      <ChevronLeft size={12} /> previous
                    </span>
                    <span className="text-[13px] text-[var(--foreground)] group-hover:text-red-500 transition-colors mt-1 block">
                      {prevArticle.title}
                    </span>
                  </Link>
                ) : (
                  <div />
                )}
                {nextArticle ? (
                  <Link to={`/article/${nextArticle.slug}`} className="group text-right">
                    <span className="font-mono text-[11px] text-[var(--muted-foreground)] flex items-center gap-1 justify-end">
                      next <ChevronRight size={12} />
                    </span>
                    <span className="text-[13px] text-[var(--foreground)] group-hover:text-red-500 transition-colors mt-1 block">
                      {nextArticle.title}
                    </span>
                  </Link>
                ) : (
                  <div />
                )}
              </div>
            </footer>
          </article>
        </div>
      </div>
    </div>
  );
}
