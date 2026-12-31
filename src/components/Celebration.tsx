// src/components/Celebration.tsx
// Celebraciones a pantalla completa: confeti con los colores del equipo y una
// tarjeta grande ("¡JONRÓN!", "¡GANAMOS!"). Nunca bloquea: no recibe toques y
// se va sola en unos segundos, así el anotador puede seguir anotando.
//
// Desde cualquier parte: celebrate({ kind: 'hr', title: '¡JONRÓN!', subtitle: '#5 Carlos' })
'use client';

import { useEffect, useRef, useState } from 'react';

export type CelebrationKind = 'hr' | 'win';

export interface CelebrationDetail {
  kind: CelebrationKind;
  title: string;
  subtitle?: string;
}

const EVENT = 'atleticos:celebrate';

export function celebrate(detail: CelebrationDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<CelebrationDetail>(EVENT, { detail }));
  // Un pequeño "golpe" en Android (el iPhone no lo permite desde la web)
  navigator.vibrate?.(detail.kind === 'hr' ? [40, 60, 120] : [60, 80, 60, 80, 160]);
}

// Colores del logo: azul marino, dorado, crema y blanco
const COLORS = ['#10224a', '#d6a440', '#f3d68a', '#fbf3e1', '#ffffff', '#1d3a7a'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  spin: number;
  color: string;
  shape: 'rect' | 'circle';
  wobble: number;
}

/** Confeti en un canvas: ráfagas desde abajo (jonrón al centro, victoria desde las esquinas) */
function runConfetti(canvas: HTMLCanvasElement, kind: CelebrationKind, duration: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => undefined;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  const particles: Particle[] = [];
  const burst = (x: number, angle: number, spread: number, count: number, power: number) => {
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const speed = power * (0.55 + Math.random() * 0.6);
      particles.push({
        x,
        y: h + 10,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        size: 6 + Math.random() * 7,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        shape: Math.random() < 0.7 ? 'rect' : 'circle',
        wobble: Math.random() * Math.PI * 2,
      });
    }
  };
  const power = Math.max(16, h / 32); // los más rápidos llegan casi hasta arriba
  if (kind === 'hr') {
    burst(w / 2, -Math.PI / 2, 0.9, 160, power * 1.05);
  } else {
    burst(0, -Math.PI / 3, 0.6, 130, power * 1.1);
    burst(w, (-2 * Math.PI) / 3, 0.6, 130, power * 1.1);
    setTimeout(() => burst(w / 2, -Math.PI / 2, 1.2, 90, power * 0.9), 450);
  }

  const start = performance.now();
  let last = start;
  let frame = 0;
  const tick = (now: number) => {
    const elapsed = now - start;
    // Mismo movimiento en pantallas de 60 o 120 cuadros por segundo
    const dt = Math.min(3, (now - last) / 16.67);
    last = now;
    ctx.clearRect(0, 0, w, h);
    // Se desvanece en el último tercio
    ctx.globalAlpha = Math.max(0, Math.min(1, (duration - elapsed) / (duration / 3)));
    for (const p of particles) {
      p.vy += 0.32 * dt; // gravedad
      const drag = Math.pow(0.99, dt); // aire
      p.vx *= drag;
      p.vy *= drag;
      p.wobble += 0.12 * dt;
      p.x += (p.vx + Math.sin(p.wobble) * 0.8) * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        // Simula el giro del papel encogiendo un lado
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, (p.size / 2) * Math.abs(Math.cos(p.wobble)));
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (elapsed < duration) frame = requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, w, h);
  };
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

const SHOW_MS = { hr: 2600, win: 3800 } as const;

export function CelebrationLayer() {
  const [current, setCurrent] = useState<(CelebrationDetail & { key: number }) | null>(null);
  const [leaving, setLeaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const onCelebrate = (e: Event) => {
      const detail = (e as CustomEvent<CelebrationDetail>).detail;
      setLeaving(false);
      setCurrent({ ...detail, key: Date.now() });
    };
    window.addEventListener(EVENT, onCelebrate);
    return () => window.removeEventListener(EVENT, onCelebrate);
  }, []);

  useEffect(() => {
    if (!current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = !reduce && canvasRef.current ? runConfetti(canvasRef.current, current.kind, SHOW_MS[current.kind] + 600) : undefined;
    const leave = setTimeout(() => setLeaving(true), SHOW_MS[current.kind]);
    const clear = setTimeout(() => setCurrent(null), SHOW_MS[current.kind] + 650);
    return () => {
      stop?.();
      clearTimeout(leave);
      clearTimeout(clear);
    };
  }, [current]);

  if (!current) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center" aria-live="assertive">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />
      <div
        key={current.key}
        data-leaving={leaving}
        className="celebration-card relative mx-6 max-w-md rounded-3xl border-4 border-[#d6a440] bg-[#10224a]/95 px-10 py-8 text-center shadow-2xl"
      >
        <p className="text-5xl" aria-hidden>
          {current.kind === 'hr' ? '⚾' : '🏆'}
        </p>
        <p className="celebration-title mt-2 font-display text-5xl font-black uppercase tracking-wider sm:text-6xl">
          {current.title}
        </p>
        {current.subtitle && <p className="mt-3 text-xl font-semibold text-[#fbf3e1]">{current.subtitle}</p>}
      </div>
    </div>
  );
}
