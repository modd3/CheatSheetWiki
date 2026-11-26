import { Link } from 'react-router-dom';

interface TagBadgeProps {
  name: string;
  count?: number;
  onClick?: () => void;
  /** Render as a router link instead of a button. */
  to?: string;
  active?: boolean;
}

const baseClass =
  'font-mono text-[11px] px-2.5 py-1 rounded-full border transition-colors duration-150';
const idleClass =
  'bg-[var(--border)] border-transparent text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]';
const activeClass = 'bg-red-500/10 border-red-500/40 text-red-500';

export default function TagBadge({ name, count, onClick, to, active = false }: TagBadgeProps) {
  const className = `${baseClass} ${active ? activeClass : idleClass}`;
  const label = (
    <>
      {name}
      {count !== undefined && (
        <>
          {' '}
          <span className="text-[var(--muted-foreground)] opacity-60">&middot; {count}</span>
        </>
      )}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={className}>
        {label}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={className}>
      {label}
    </button>
  );
}
