import { Link } from 'react-router-dom';
import { Github } from 'lucide-react';
import LogoBlock from '../components/LogoBlock';
import Footer from '../components/Footer';
import { useContributors } from '../lib/hooks';
import { useSeo, SITE_URL } from '../lib/seo';
import HeaderWave from '@/components/HeaderWave';

const GITHUB_URL = 'https://github.com/modd3/CheatSheetWiki';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function ContributorsPage() {
  const { data: contributors, loading, error } = useContributors();

  useSeo({
    title: 'Contributors',
    description:
      'Meet the people who write, review, and maintain the cheat sheets and field notes on cheatsheet.wiki.',
    path: '/contributors',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Contributors · cheatsheet.wiki',
      url: `${SITE_URL}/contributors`,
      about: { '@type': 'Organization', name: 'cheatsheet.wiki' },
    },
  });

  return (
    <div className="min-h-[100dvh] pb-20">
      <div className="max-w-[1000px] mx-auto px-6 md:px-10 lg:px-20 pt-10">
        {/* Header */}
        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-10">
          <LogoBlock />
          <h1 className="font-mono text-[22px] text-[var(--heading)]">
            <span className="text-[var(--muted-foreground)]">$ </span>contributors
          </h1>
          <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--muted-foreground)]">
            <Link to="/contribute" className="hover:text-red-500 transition-colors">
              contribute
            </Link>
            <span>&middot;</span>
            <Link to="/notes" className="hover:text-[var(--foreground)] transition-colors">
              notes
            </Link>
            <span>&middot;</span>
            <Link to="/" className="hover:text-[var(--foreground)] transition-colors">
              cd ~
            </Link>
            <HeaderWave />
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed max-w-[640px]">
            This project is made possible by the people who write, review, and maintain it. Every
            cheat sheet, correction, and review helps.
          </p>
          <Link to="/contribute" className="btn-primary flex-shrink-0">
            become a contributor →
          </Link>
        </div>

        {loading && (
          <p className="font-mono text-[13px] text-[var(--muted-foreground)]">loading contributors...</p>
        )}

        {error && (
          <p className="font-mono text-[13px] text-red-500 mb-6">
            failed to load contributors: {error}
          </p>
        )}

        {!loading && !error && (contributors ?? []).length === 0 && (
          <p className="font-mono text-[13px] text-[var(--muted-foreground)]">
            no contributors yet. be the first —{' '}
            <Link to="/contribute" className="text-red-500 hover:underline">
              create an account and submit a cheat sheet
            </Link>
            .
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(contributors ?? []).map((contributor) => (
            <article
              key={contributor.id}
              className="border border-[var(--border)] rounded-lg p-5 bg-[var(--card)] hover:border-red-500/40 transition-colors duration-150"
            >
              <div className="flex items-start gap-4">
                {contributor.avatarUrl ? (
                  <img
                    src={contributor.avatarUrl}
                    alt={contributor.name}
                    className="w-11 h-11 rounded-full border border-[var(--border)] object-cover flex-shrink-0"
                    loading="lazy"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-11 h-11 rounded-full border border-[var(--border)] bg-[var(--border)] flex items-center justify-center font-mono text-[12px] text-[var(--muted-foreground)] flex-shrink-0"
                  >
                    {initials(contributor.name)}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-mono text-[15px] text-[var(--foreground)] leading-tight">
                      {contributor.name}
                    </h2>
                    {(contributor.role === 'admin' || contributor.role === 'reviewer') && (
                      <span className="pill pill-role">{contributor.role}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[var(--muted-foreground)] mt-1">
                    <span>@{contributor.username}</span>
                    <span>&middot;</span>
                    <span>{contributor.contributions} contributions</span>
                    <span>&middot;</span>
                    <span>joined {contributor.joined}</span>
                  </div>
                </div>
              </div>

              {contributor.bio && (
                <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed mt-4">
                  {contributor.bio}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-1.5 mt-4">
                {contributor.expertise.map((item) => (
                  <span
                    key={item}
                    className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--border)] text-[var(--muted-foreground)]"
                  >
                    {item}
                  </span>
                ))}
              </div>

              {contributor.github && (
                <a
                  href={`https://github.com/${contributor.github}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--muted-foreground)] hover:text-red-500 transition-colors mt-4"
                >
                  <Github size={12} />
                  {contributor.github}
                </a>
              )}
            </article>
          ))}
        </div>

        <div className="mt-12 pt-6 border-t border-[var(--border)] font-mono text-[11px] text-[var(--muted-foreground)] flex flex-wrap items-center justify-between gap-3">
          <span>
            want to be listed here?{' '}
            <Link to="/contribute" className="text-red-500 hover:underline">
              sign in and submit a cheat sheet or edit →
            </Link>
          </span>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-red-500 transition-colors"
          >
            source on github
          </a>
        </div>
      </div>
      <Footer />
    </div>
  );
}
