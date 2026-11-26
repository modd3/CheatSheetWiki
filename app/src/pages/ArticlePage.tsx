import { useRef, useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import LogoBlock from '../components/LogoBlock';
import ThemeToggle from '../components/ThemeToggle';

import { useArticle, useArticles } from '../lib/hooks';
import { ChevronLeft, ChevronRight } from 'lucide-react';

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

function parseContent(content: string): { type: string; content: string; level?: number }[] {
  const lines = content.split('\n').filter((l) => l.trim());
  const blocks: { type: string; content: string; level?: number }[] = [];

  let currentParagraph = '';

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('## ')) {
      if (currentParagraph) {
        blocks.push({ type: 'paragraph', content: currentParagraph.trim() });
        currentParagraph = '';
      }
      blocks.push({ type: 'heading', content: trimmed.replace('## ', ''), level: 2 });
    } else if (trimmed.startsWith('— ')) {
      if (currentParagraph) {
        blocks.push({ type: 'paragraph', content: currentParagraph.trim() });
        currentParagraph = '';
      }
      // List item
      blocks.push({ type: 'list', content: trimmed.replace('— ', '') });
    } else if (trimmed.startsWith('**') && trimmed.endsWith('**')) {
      if (currentParagraph) {
        blocks.push({ type: 'paragraph', content: currentParagraph.trim() });
        currentParagraph = '';
      }
      blocks.push({ type: 'bold', content: trimmed.slice(2, -2) });
    } else {
      currentParagraph += (currentParagraph ? ' ' : '') + trimmed;
    }
  }

  if (currentParagraph) {
    blocks.push({ type: 'paragraph', content: currentParagraph.trim() });
  }

  return blocks;
}

export default function ArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: article, loading, error } = useArticle(slug);
  // Fetched once for prev/next navigation; cheap since the list endpoint is already used elsewhere.
  const { data: allArticles } = useArticles();
  const articleRef = useRef<HTMLDivElement>(null);
  const [activeSection, setActiveSection] = useState('');
  const [tocCollapsed, setTocCollapsed] = useState(false);

  // Get prev/next articles
  const currentIndex = (allArticles ?? []).findIndex((a) => a.slug === slug);
  const prevArticle = currentIndex > 0 ? allArticles![currentIndex - 1] : null;
  const nextArticle =
    allArticles && currentIndex >= 0 && currentIndex < allArticles.length - 1
      ? allArticles[currentIndex + 1]
      : null;

  // Parse sections for TOC
  const sections = useMemo(() => {
    if (!article) return [];
    const lines = article.content.split('\n');
    return lines
      .filter((l) => l.trim().startsWith('## '))
      .map((l) => l.trim().replace('## ', ''));
  }, [article]);

  // ScrollTrigger for TOC active section
  useGSAP(() => {
    if (!articleRef.current || sections.length === 0) return;

    const headingElements = articleRef.current.querySelectorAll('[data-section]');
    headingElements.forEach((el) => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top 30%',
        end: 'bottom 30%',
        onEnter: () => setActiveSection(el.getAttribute('data-section') || ''),
        onEnterBack: () => setActiveSection(el.getAttribute('data-section') || ''),
      });
    });

    return () => {
      ScrollTrigger.getAll().forEach((st) => st.kill());
    };
  }, { scope: articleRef, dependencies: [sections] });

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

  const contentBlocks = parseContent(article.content);

  return (
    <div className="min-h-[100dvh]">
      <ReadingProgressBar />

      {/* Header */}
      <div className="max-w-[1000px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        <div className="flex items-center justify-between mb-8">
          <LogoBlock />
          <ThemeToggle />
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
                      key={section}
                      href={`#${section}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`block font-mono text-[11px] py-1 transition-colors duration-100 ${
                        activeSection === section
                          ? 'text-red-500 border-l-2 border-red-500 pl-2'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] pl-2.5'
                      }`}
                    >
                      <span className="text-[var(--muted-foreground)]">$ </span>
                      {section}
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
              <span className="font-mono text-[13px] text-[var(--muted-foreground)] bracket">
                {article.category}
              </span>
              <h1 className="font-mono text-[22px] text-[var(--foreground)] mt-3 leading-tight">
                {article.title}
              </h1>
              <div className="flex items-center gap-2 mt-3 font-mono text-[11px] text-[var(--muted-foreground)]">
                <span>{article.date}</span>
                <span>&middot;</span>
                <span>{article.readingTime}</span>
                <span>&middot;</span>
                <span>cheatsheet.wiki</span>
              </div>
              <p className="text-[13px] text-[var(--muted-foreground)] mt-3 leading-relaxed">
                {article.description}
              </p>
            </header>

            {/* Article body */}
            <div className="prose-custom">
              {contentBlocks.map((block, i) => {
                if (block.type === 'heading') {
                  return (
                    <h2
                      key={i}
                      id={block.content}
                      data-section={block.content}
                      className="font-mono text-[15px] text-[var(--foreground)] mt-8 mb-3 bracket"
                    >
                      {block.content}
                    </h2>
                  );
                }
                if (block.type === 'paragraph') {
                  return (
                    <p key={i} className="text-[14px] text-[var(--foreground)] leading-[1.65] mb-4">
                      {block.content}
                    </p>
                  );
                }
                if (block.type === 'list') {
                  return (
                    <div key={i} className="flex gap-2 text-[14px] text-[var(--foreground)] leading-[1.65] mb-2 pl-2">
                      <span className="text-[var(--muted-foreground)] flex-shrink-0">—</span>
                      <span>{block.content}</span>
                    </div>
                  );
                }
                if (block.type === 'bold') {
                  return (
                    <p key={i} className="text-[14px] font-medium text-[var(--foreground)] leading-[1.65] mb-4">
                      {block.content}
                    </p>
                  );
                }
                return null;
              })}

              {/* Code blocks */}
              {article.codeBlocks?.map((cb, i) => (
                <div key={i} className="code-block my-6">
                  {/* Terminal chrome */}
                  <div className="flex items-center justify-between px-4 h-9 border-b border-zinc-800">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                      <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                      <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
                    </div>
                    <span className="font-mono text-[10px] text-zinc-500 uppercase">{cb.language}</span>
                  </div>
                  <pre>
                    <code>{cb.code}</code>
                  </pre>
                </div>
              ))}
            </div>

            {/* Article footer */}
            <footer className="mt-12 pt-6 border-t border-[var(--border)]">
              {/* Tags */}
              <div className="flex flex-wrap gap-2 mb-6">
                {article.tags.map((tag) => (
                  <span key={tag} className="font-mono text-[11px] text-[var(--muted-foreground)] bracket">
                    {tag}
                  </span>
                ))}
              </div>

              {/* Share */}
              <div className="flex items-center gap-4 mb-8">
                <span className="font-mono text-[11px] text-[var(--muted-foreground)] cursor-pointer hover:text-red-500 transition-colors">
                  share on x
                </span>
                <span className="font-mono text-[11px] text-[var(--muted-foreground)] cursor-pointer hover:text-red-500 transition-colors">
                  copy link
                </span>
              </div>

              {/* Prev/Next navigation */}
              <div className="grid grid-cols-2 gap-4">
                {prevArticle ? (
                  <Link
                    to={`/article/${prevArticle.slug}`}
                    className="group"
                  >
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
                  <Link
                    to={`/article/${nextArticle.slug}`}
                    className="group text-right"
                  >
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
