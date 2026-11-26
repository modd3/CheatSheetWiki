interface CategoryTabProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

export default function CategoryTab({ label, active, onClick }: CategoryTabProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`font-mono text-[13px] px-3 py-1.5 rounded-md border transition-all duration-150 ${
        active
          ? 'bg-red-500/10 border-red-500/40 text-red-500'
          : 'border-transparent text-[var(--muted-foreground)] hover:bg-[var(--border)] hover:text-[var(--foreground)]'
      }`}
    >
      {label}
    </button>
  );
}
