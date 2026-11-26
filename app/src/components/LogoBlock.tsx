import { Link } from 'react-router-dom';

export default function LogoBlock() {
  return (
    <Link to="/" className="block">
      <div className="font-mono text-xs font-semibold tracking-tight text-[var(--foreground)]">
        cheatsheet<span className="text-red-500">.</span>wiki
      </div>
      <div className="font-mono text-[11px] text-[var(--muted-foreground)] mt-0.5">
        // personal notes, links and tips from a software engineer.
      </div>
    </Link>
  );
}
