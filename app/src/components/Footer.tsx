import { Link } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border)] py-8 mt-16">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-20 flex flex-col sm:flex-row items-center justify-between gap-4">
        <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
          &copy; {new Date().getFullYear()} cheatsheet.wiki
        </span>
        <nav className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
          <Link to="/notes" className="hover:text-red-500 transition-colors">
            notes
          </Link>
          <span>&middot;</span>
          <Link to="/contribute" className="hover:text-red-500 transition-colors">
            contribute
          </Link>
          <span>&middot;</span>
          <Link to="/contributors" className="hover:text-red-500 transition-colors">
            contributors
          </Link>
          <span>&middot;</span>
          <Link to="/admin" className="hover:text-red-500 transition-colors">
            admin
          </Link>
          <span>&middot;</span>
          <a
            href="https://github.com/modd3/CheatSheetWiki"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-red-500 transition-colors"
          >
            github
          </a>
          <span>&middot;</span>
          <a href="/sitemap.xml" className="hover:text-red-500 transition-colors">
            sitemap
          </a>
        </nav>
        <ThemeToggle />
      </div>
    </footer>
  );
}
