import { useRef, useState, useEffect } from 'react';
import NumberFlow from '@number-flow/react';

interface NumberFlowStatProps {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export default function NumberFlowStat({ value, prefix = '', suffix = '', className = '' }: NumberFlowStatProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const [triggered, setTriggered] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTriggered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  // Show static value during SSR/hydration
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {mounted && triggered ? (
        <NumberFlow value={value} />
      ) : (
        <span>{value.toLocaleString()}</span>
      )}
      {suffix}
    </span>
  );
}
