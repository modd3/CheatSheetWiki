import { Link } from 'react-router-dom';
import { type Article } from '../lib/api';

interface ArticleListRowProps {
  article: Article;
}

export default function ArticleListRow({ article }: ArticleListRowProps) {
  return (
    <Link
      to={`/article/${article.slug}`}
      className="group flex items-center h-11 px-3 border-b border-[var(--border)] transition-colors duration-150 hover:bg-[var(--border)]"
    >
      <span className="w-2 h-2 rounded-full bg-red-500 mr-3 flex-shrink-0" />
      <span className="text-[14px] text-[var(--foreground)] truncate flex-1 group-hover:text-[var(--foreground)] transition-colors">
        {article.title}
      </span>
      <span className="font-mono text-[11px] text-[var(--muted-foreground)] flex-shrink-0 ml-4">
        {article.date}
      </span>
    </Link>
  );
}
