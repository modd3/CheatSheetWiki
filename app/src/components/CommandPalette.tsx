import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCommandPalette } from '../hooks/useCommandPalette';
import { useDebouncedValue, useSearch } from '../lib/hooks';

interface PaletteItem {
  id: string;
  label: string;
  hint?: string;
  to: string;
  group: string;
}

const NAV_ITEMS: PaletteItem[] = [
  { id: 'home', label: 'home', hint: 'landing page', to: '/', group: 'go' },
  { id: 'notes', label: 'notes', hint: 'all cheat sheets and field notes', to: '/notes', group: 'go' },
  {
    id: 'contribute',
    label: 'contribute',
    hint: 'write a cheat sheet or suggest an edit',
    to: '/contribute',
    group: 'go',
  },
  {
    id: 'contributors',
    label: 'contributors',
    hint: 'people behind cheatsheet.wiki',
    to: '/contributors',
    group: 'go',
  },
  {
    id: 'admin',
    label: 'admin',
    hint: 'review submissions and manage content',
    to: '/admin',
    group: 'go',
  },
  { id: 'resume', label: 'resume', hint: 'about / cv', to: '/resume', group: 'go' },
];

export default function CommandPalette() {
  const { open, setOpen } = useCommandPalette();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = query.trim();
  const debouncedQuery = useDebouncedValue(trimmed, 180);
  const { data: results, loading } = useSearch({ q: debouncedQuery, limit: 6 });

  // Global shortcut: Cmd/Ctrl+K toggles, Escape closes.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen(!open);
      } else if (event.key === 'Escape' && open) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  // Reset and focus when opened, and lock background scrolling.
  useEffect(() => {
    if (!open) return;

    const frame = requestAnimationFrame(() => {
      setQuery('');
      setActiveIndex(0);
      inputRef.current?.focus();
    });

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const items = useMemo(() => {
    const search = trimmed.toLowerCase();

    const articleItems: PaletteItem[] = (results ?? []).map((article) => ({
      id: `article-${article.id}`,
      label: article.title,
      hint: `${article.category} · ${article.date}`,
      to: `/article/${article.slug}`,
      group: 'notes',
    }));

    const searchAll: PaletteItem[] = trimmed
      ? [
          {
            id: 'search-all',
            label: `search all notes for “${trimmed}”`,
            hint: 'open the full results page',
            to: `/notes?q=${encodeURIComponent(trimmed)}`,
            group: 'search',
          },
        ]
      : [];

    const nav = NAV_ITEMS.filter(
      (item) =>
        !search ||
        item.label.toLowerCase().includes(search) ||
        item.hint?.toLowerCase().includes(search),
    );

    return [...articleItems, ...searchAll, ...nav];
  }, [results, trimmed]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, results]);

  const select = (item: PaletteItem) => {
    navigate(item.to);
    setOpen(false);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (items.length ? (index + 1) % items.length : 0));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) =>
        items.length ? (index - 1 + items.length) % items.length : 0,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = items[activeIndex];
      if (item) select(item);
    }
  };

  if (!open) return null;

  const isTyping = trimmed !== debouncedQuery;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <button
        type="button"
        aria-label="Close command palette"
        onClick={() => setOpen(false)}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm cursor-default"
      />

      <div className="relative w-full max-w-xl bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-2xl overflow-hidden">
        {/* Input */}
        <div className="flex items-center gap-2 px-4 h-12 border-b border-[var(--border)]">
          <span className="font-mono text-[var(--muted-foreground)]">&gt;</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="search notes or jump to..."
            className="flex-1 bg-transparent font-mono text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none"
            aria-label="Search notes or navigate"
          />
          {(loading || isTyping) && trimmed && (
            <span className="font-mono text-[10px] text-[var(--muted-foreground)]">searching...</span>
          )}
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 border border-[var(--border)] rounded text-[var(--muted-foreground)]">
            esc
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto py-2">
          {items.length === 0 ? (
            <p className="px-4 py-6 font-mono text-[12px] text-[var(--muted-foreground)]">
              no results.
            </p>
          ) : (
            items.map((item, index) => (
              <button
                key={item.id}
                type="button"
                onClick={() => select(item)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`w-full text-left px-4 py-2 flex items-center justify-between gap-3 transition-colors duration-75 ${
                  index === activeIndex ? 'bg-[var(--border)]' : 'hover:bg-[var(--border)]'
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-[13px] text-[var(--foreground)] truncate">
                    {item.label}
                  </span>
                  {item.hint && (
                    <span className="block font-mono text-[10px] text-[var(--muted-foreground)] truncate">
                      {item.hint}
                    </span>
                  )}
                </span>
                <span className="font-mono text-[10px] uppercase text-[var(--muted-foreground)] flex-shrink-0">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 h-9 border-t border-[var(--border)] font-mono text-[10px] text-[var(--muted-foreground)]">
          <span>↑↓ navigate · ↵ open</span>
          <span>⌘K toggle</span>
        </div>
      </div>
    </div>
  );
}
