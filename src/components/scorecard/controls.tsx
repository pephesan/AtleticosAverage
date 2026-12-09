// src/components/scorecard/controls.tsx
// Controles táctiles compartidos del scorecard: opciones grandes y contador +/−.
'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Chip({
  selected,
  onClick,
  children,
  className,
  title,
  disabled,
}: {
  selected?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        'min-h-10 rounded-md border-2 px-3 py-1.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        selected
          ? 'border-leather bg-leather text-leather-foreground'
          : 'border-border bg-card hover:border-primary hover:text-primary',
        className
      )}
    >
      {children}
    </button>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 20,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  return (
    <div className="inline-flex items-center rounded-md border-2 border-border bg-card" role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        className="flex h-11 w-11 items-center justify-center hover:bg-muted disabled:opacity-30"
        aria-label={`Menos ${label}`}
      >
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-10 text-center font-scoreboard text-2xl" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        className="flex h-11 w-11 items-center justify-center hover:bg-muted disabled:opacity-30"
        aria-label={`Más ${label}`}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Indicador de outs: tres focos */
export function OutsLights({ outs }: { outs: number }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`${Math.min(outs, 3)} outs`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn(
            'h-4 w-4 rounded-full border-2',
            i < outs ? 'border-loss bg-loss shadow-[0_0_8px_var(--loss)]' : 'border-scoreboard-muted/50'
          )}
        />
      ))}
    </div>
  );
}
