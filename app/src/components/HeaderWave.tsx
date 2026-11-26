import type { ReactNode } from 'react';

/**
 * Subtly animated wave strip that sits behind a header.
 * Place it inside a `relative` header container, absolutely positioned at the bottom.
 */
export default function HeaderWave({ className = '' }: { className?: string }) {
  const waveFill = 'var(--heading)';

  return (
    <div
      className={`pointer-events-none absolute -bottom-[2px] left-0 right-0 h-20 overflow-hidden z-[-1] ${className}`}
    >
      <svg
        width="100%"
        height="100"
        viewBox="0 0 1600 100"
        preserveAspectRatio="none"
        className="fill-[var(--heading)]"
        style={{ fill: waveFill }}
      >
        {/* Primary wave layer */}
        <path
          d="M0 50 Q 200 32 400 50 T 1200 50 T 1600 50 V 100 H 0 Z"
          className="opacity-20 animate-[wave_7s_ease-in-out_infinite]"
        />
        {/* Secondary wave layer, slower and offset */}
        <path
          d="M0 42 Q 300 58 600 42 T 1600 42 V 100 H 0 Z"
          className="opacity-10 animate-[wave_9s_ease-in-out_infinite]"
          style={{ animationDelay: '2.5s' }}
        />
      </svg>
    </div>
  );
}
