interface TagBadgeProps {
  name: string;
  count?: number;
  onClick?: () => void;
}

export default function TagBadge({ name, count, onClick }: TagBadgeProps) {
  return (
    <button
      onClick={onClick}
      className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-[var(--border)] text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors duration-150"
    >
      {name}
      {count !== undefined && (
        <>
          {' '}
          <span className="text-[var(--muted-foreground)] opacity-60">&middot; {count}</span>
        </>
      )}
    </button>
  );
}
