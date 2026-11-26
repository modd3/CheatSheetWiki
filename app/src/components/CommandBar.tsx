import { useCommandPalette } from '../hooks/useCommandPalette';

export default function CommandBar() {
  const { setOpen } = useCommandPalette();

  return (
    <button
      onClick={() => setOpen(true)}
      className="fixed bottom-0 left-0 right-0 h-12 flex items-center justify-between px-4 border-t border-[var(--border)] bg-[var(--card)] z-50 transition-colors duration-150 hover:bg-[var(--border)]"
      aria-label="Open command palette"
    >
      <span className="font-mono text-sm text-[var(--muted-foreground)]">
        cd /
      </span>
      <div className="flex items-center gap-1">
        <kbd className="font-mono text-xs px-1.5 py-0.5 border border-[var(--border)] rounded text-[var(--muted-foreground)]">
          ⌘
        </kbd>
        <kbd className="font-mono text-xs px-1.5 py-0.5 border border-[var(--border)] rounded text-[var(--muted-foreground)]">
          K
        </kbd>
      </div>
    </button>
  );
}