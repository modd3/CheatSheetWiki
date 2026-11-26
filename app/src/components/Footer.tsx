import ThemeToggle from './ThemeToggle';

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border)] py-8 mt-16">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 lg:px-20 flex flex-col sm:flex-row items-center justify-between gap-4">
        <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
          &copy; 2025 cheatsheet.wiki
        </span>
        <nav className="flex items-center gap-2 font-mono text-[11px] text-[var(--muted-foreground)]">
          <a href="#" className="hover:text-red-500 transition-colors">rss</a>
          <span>&middot;</span>
          <a href="#" className="hover:text-red-500 transition-colors">github</a>
          <span>&middot;</span>
          <a href="#" className="hover:text-red-500 transition-colors">twitter</a>
          <span>&middot;</span>
          <a href="#" className="hover:text-red-500 transition-colors">mail</a>
        </nav>
        <ThemeToggle />
      </div>
    </footer>
  );
}
