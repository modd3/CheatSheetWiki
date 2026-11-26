import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';

export default function BootOverlay() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(true);
  const hasBooted = useRef(false);

  useEffect(() => {
    if (hasBooted.current) {
      setVisible(false);
      return;
    }
    hasBooted.current = true;

    const text = 'booting...';
    const textEl = textRef.current;
    const cursorEl = cursorRef.current;
    const overlayEl = overlayRef.current;

    if (!textEl || !cursorEl || !overlayEl) return;

    // Clear and prepare character spans
    textEl.innerHTML = '';
    const chars: HTMLSpanElement[] = [];

    for (let i = 0; i < text.length; i++) {
      const span = document.createElement('span');
      span.textContent = text[i];
      span.style.opacity = '0';
      textEl.appendChild(span);
      chars.push(span);
    }

    // Typewriter animation
    const tl = gsap.timeline();

    tl.to(chars, {
      opacity: 1,
      duration: 0.03,
      stagger: 0.05,
      ease: 'none',
    });

    // Blink cursor a couple times
    tl.to(cursorEl, {
      opacity: 0,
      duration: 0.4,
      repeat: 3,
      yoyo: true,
      ease: 'steps(1)',
    });

    // Fade out overlay
    tl.to(overlayEl, {
      opacity: 0,
      duration: 0.4,
      ease: 'power2.out',
      onComplete: () => {
        setVisible(false);
        // Trigger a custom event for page entrance
        window.dispatchEvent(new Event('bootcomplete'));
      },
    });

    return () => {
      tl.kill();
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      style={{ backgroundColor: 'var(--background)' }}
    >
      <div className="font-mono text-sm">
        <span ref={textRef} className="text-[var(--foreground)]" />
        <span
          ref={cursorRef}
          className="inline-block w-[2px] h-[1em] bg-red-500 ml-[2px] align-text-bottom"
        />
      </div>
    </div>
  );
}
