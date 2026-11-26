interface CategoryTabProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

export default function CategoryTab({ label, active, onClick }: CategoryTabProps) {
  return (
    <button
      onClick={onClick}
      className={`font-mono text-[13px] px-3 py-1.5 rounded-md transition-all duration-150 ${
        active
          ? 'bg-blue-50 text-slate-800 border border-slate-300'
          : 'text-slate-400 hover:bg-slate-100 border border-transparent'
      }`}
    >
      {label}
    </button>
  );
}
