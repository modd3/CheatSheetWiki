import { useTheme } from '../hooks/useTheme';
import { Moon, Sun, Coffee, Droplets } from 'lucide-react';

const icons = {
  dark: Moon,
  light: Sun,
  cream: Coffee,
  blue: Droplets,
};

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const Icon = icons[theme];

  return (
    <button
      onClick={toggleTheme}
      className={`w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--muted-foreground)] transition-colors duration-150 ${className}`}
      aria-label="Toggle theme"
      title={`Current: ${theme} (click to cycle)`}
    >
      <Icon size={14} />
    </button>
  );
}
