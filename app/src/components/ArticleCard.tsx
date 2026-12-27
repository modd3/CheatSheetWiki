import { Link } from 'react-router-dom';
import { type Article } from '../lib/api';

interface ArticleCardProps {
  article: Article;
  size?: 'sm' | 'md' | 'lg';
}

export default function ArticleCard({ article, size = 'md' }: ArticleCardProps) {
  const sizeClasses = {
    sm: 'p-3 h-[140px]',
    md: 'overflow-hidden h-[260px]',
    lg: 'overflow-hidden h-[340px]',
  };

  return (
    <Link
      to={`/article/${article.slug}`}
      className={`group block bg-[var(--card)] border border-[var(--border)] rounded-lg transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${sizeClasses[size]}`}
    >
      {(size === 'md' || size === 'lg') && (
        <div className="border-b border-[var(--border)] bg-[var(--muted)] px-3 py-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--muted-foreground)]">
            {article.category}
          </span>
        </div>
      )}
      <div className={size === 'sm' ? '' : 'p-3'}>
        <h3
          className={`font-mono text-[var(--foreground)] leading-tight group-hover:text-red-500 transition-colors duration-150 ${
            size === 'lg' ? 'text-[15px]' : 'text-[13px]'
          }`}
        >
          {article.title}
        </h3>
        <div className="flex items-center gap-2 mt-1.5">
          <span className="font-mono text-[11px] text-[var(--muted-foreground)]">{article.date}</span>
          <span className="text-[var(--border)]">&middot;</span>
          <span className="font-mono text-[11px] text-[var(--muted-foreground)]">{article.readingTime}</span>
        </div>
        {(size === 'md' || size === 'lg') && (
          <p className="text-[13px] text-[var(--muted-foreground)] mt-2 line-clamp-2">
            {article.description}
          </p>
        )}
      </div>
    </Link>
  );
}
