// src/components/admin/PositionPicker.tsx
// Elegir la posición principal (una) y las secundarias (varias) de un jugador.
'use client';

import { POSITION_OPTIONS } from '@/lib/positions';
import { cn } from '@/lib/utils';

const chipBase =
  'h-10 min-w-12 rounded-md border-2 px-3 font-display text-sm font-semibold tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-30';

export function PositionPicker({
  position,
  secondary,
  onChange,
  idPrefix = 'pos',
}: {
  position: string;
  secondary: string[];
  onChange: (value: { position: string; secondary_positions: string[] }) => void;
  idPrefix?: string;
}) {
  const choosePrimary = (value: string) =>
    onChange({ position: value, secondary_positions: secondary.filter((p) => p !== value) });

  const toggleSecondary = (value: string) =>
    onChange({
      position,
      secondary_positions: secondary.includes(value) ? secondary.filter((p) => p !== value) : [...secondary, value],
    });

  return (
    <div className="space-y-3">
      <div>
        <p id={`${idPrefix}-primary`} className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Posición principal
        </p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${idPrefix}-primary`}>
          {POSITION_OPTIONS.map((pos) => (
            <button
              key={pos.value}
              type="button"
              role="radio"
              aria-checked={position === pos.value}
              title={pos.label}
              onClick={() => choosePrimary(pos.value)}
              className={cn(
                chipBase,
                position === pos.value
                  ? 'border-leather bg-leather text-leather-foreground'
                  : 'border-border bg-card hover:border-primary hover:text-primary'
              )}
            >
              {pos.value}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p id={`${idPrefix}-secondary`} className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          También puede jugar <span className="normal-case tracking-normal">(opcional, varias)</span>
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`${idPrefix}-secondary`}>
          {POSITION_OPTIONS.map((pos) => {
            const isPrimary = position === pos.value;
            const checked = !isPrimary && secondary.includes(pos.value);
            return (
              <button
                key={pos.value}
                type="button"
                role="checkbox"
                aria-checked={checked}
                title={isPrimary ? 'Ya es su posición principal' : pos.label}
                disabled={isPrimary}
                onClick={() => toggleSecondary(pos.value)}
                className={cn(
                  chipBase,
                  checked
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-dashed border-border bg-card hover:border-primary hover:text-primary'
                )}
              >
                {pos.value}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
