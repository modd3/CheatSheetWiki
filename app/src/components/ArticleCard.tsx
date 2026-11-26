import { Link } from 'react-router-dom';
import { type Article } from '../lib/api';
import { generateMeshBlobs, darkenColor } from '../lib/gradientMesh';
import { useTheme } from '../hooks/useTheme';

interface ArticleCardProps {
  article: Article;
  size?: 'sm' | 'md' | 'lg';
}

export default function ArticleCard({ article, size = 'md' }: ArticleCardProps) {
  const { theme } = useTheme();
  const blobs = generateMeshBlobs(article.id);
  const isDark = theme === 'dark';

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
        <div className="relative overflow-hidden rounded-t-lg" style={{ height: size === 'lg' ? 160 : 120 }}>
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-[#1a1a2e]">
            {blobs.map((blob, i) => (
              <div
                key={i}
                className={`absolute rounded-full ${blob.animationClass}`}
                style={{
                  left: `${blob.x}%`,
                  top: `${blob.y}%`,
                  width: `${blob.size}%`,
                  height: `${blob.size}%`,
                  backgroundColor: isDark ? darkenColor(blob.color, 0.2) : blob.color,
                  opacity: isDark ? blob.opacity + 0.1 : blob.opacity,
                  filter: 'blur(40px)',
                  transform: 'translate(-50%, -50%)',
                }}
              />
            ))}
          </div>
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
