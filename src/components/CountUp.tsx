// src/components/CountUp.tsx
// Muestra un número (o un texto con números, como ".312" o "5-2") contando
// desde cero al aparecer. Conserva el formato: decimales, ceros y símbolos.
'use client';

import { useEffect, useRef, useState } from 'react';

const DURATION_MS = 900;
const NUMBER = /\d+(?:\.\d+)?|\.\d+/g;

function render(text: string, progress: number) {
  return text.replace(NUMBER, (match) => {
    const decimals = match.includes('.') ? match.split('.')[1].length : 0;
    const value = parseFloat(match) * progress;
    let out = value.toFixed(decimals);
    // ".312" se queda sin el cero de adelante, como en el béisbol
    if (match.startsWith('.')) out = out.replace(/^0/, '');
    return out;
  });
}

export function CountUp({ value, className }: { value: string | number; className?: string }) {
  const text = String(value);
  const ref = useRef<HTMLSpanElement>(null);
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    if (!NUMBER.test(text)) return;
    NUMBER.lastIndex = 0;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;

    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / DURATION_MS);
      // ease-out: arranca rápido y frena al llegar
      setProgress(1 - Math.pow(1 - t, 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    // Empieza cuando el número se ve en pantalla
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setProgress(0);
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [text]);

  return (
    <span ref={ref} className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {/* El texto final siempre está disponible para lectores de pantalla */}
      <span aria-hidden>{render(text, progress)}</span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
