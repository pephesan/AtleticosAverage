// src/components/scorecard/PlayForm.tsx
// Elegir qué hizo el bateador, en lenguaje simple, y los detalles de la jugada.
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  FIELDERS,
  GROUP_LABELS,
  RESULTS,
  buildResultCode,
  getResultDef,
  type ResultGroup,
} from '@/lib/scorecard';
import { Chip, Stepper } from './controls';

export interface PlayValues {
  code: string;
  rbis: number;
  batterScored: boolean;
  runnersScored: number[];
  stolenBase: boolean;
}

export interface RunnerOption {
  atBatId: number;
  label: string;
}

const GROUP_STYLE: Record<ResultGroup, string> = {
  hit: 'border-win/40 hover:border-win hover:bg-win/10 data-[selected=true]:border-win data-[selected=true]:bg-win data-[selected=true]:text-win-foreground',
  out: 'border-border hover:border-foreground/40 hover:bg-muted data-[selected=true]:border-foreground data-[selected=true]:bg-foreground data-[selected=true]:text-background',
  onbase:
    'border-leather/40 hover:border-leather hover:bg-leather/10 data-[selected=true]:border-leather data-[selected=true]:bg-leather data-[selected=true]:text-leather-foreground',
};

/** Separa "G6-3" en código base "G" y fildeador 6 */
function splitCode(code?: string) {
  if (!code) return { base: '', fielder: undefined as number | undefined };
  const def = getResultDef(code);
  if (!def) return { base: code, fielder: undefined };
  const fielder = def.fielder && code.length > 1 ? parseInt(code.charAt(1), 10) : undefined;
  return { base: def.code, fielder: Number.isNaN(fielder) ? undefined : fielder };
}

export function PlayForm({
  mode,
  initial,
  runnerOptions = [],
  saving,
  onSubmit,
  onCancel,
}: {
  mode: 'new' | 'edit';
  initial?: Partial<PlayValues>;
  runnerOptions?: RunnerOption[];
  saving?: boolean;
  onSubmit: (values: PlayValues) => void;
  onCancel?: () => void;
}) {
  const start = splitCode(initial?.code);
  const [base, setBase] = useState(start.base);
  const [fielder, setFielder] = useState<number | undefined>(start.fielder);
  const [runnersScored, setRunnersScored] = useState<number[]>(initial?.runnersScored ?? []);
  const [batterScored, setBatterScored] = useState(initial?.batterScored ?? false);
  const [stolenBase, setStolenBase] = useState(initial?.stolenBase ?? false);
  const [rbis, setRbis] = useState(initial?.rbis ?? 0);
  // Mientras no lo toquen, las impulsadas se calculan solas
  const [rbiTouched, setRbiTouched] = useState(mode === 'edit');

  const def = base ? getResultDef(base) : undefined;
  const isHomeRun = base === 'HR';
  const effectiveBatterScored = isHomeRun || batterScored;

  const suggestedRbis = (nextBase: string, runners: number[]) => {
    const d = getResultDef(nextBase);
    if (!d || d.noRbi) return 0;
    return runners.length + (nextBase === 'HR' ? 1 : 0);
  };

  const chooseResult = (code: string) => {
    setBase(code);
    setFielder(undefined);
    if (!rbiTouched) setRbis(suggestedRbis(code, runnersScored));
  };

  const toggleRunner = (id: number) => {
    const next = runnersScored.includes(id) ? runnersScored.filter((r) => r !== id) : [...runnersScored, id];
    setRunnersScored(next);
    if (!rbiTouched && base) setRbis(suggestedRbis(base, next));
  };

  const groups: ResultGroup[] = ['hit', 'out', 'onbase'];

  return (
    <div className="space-y-5">
      {/* 1. Qué hizo */}
      <div className="space-y-3">
        {groups.map((group) => (
          <div key={group}>
            <p className="mb-1.5 font-display text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {GROUP_LABELS[group]}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {RESULTS.filter((r) => r.group === group).map((r) => (
                <button
                  key={r.code}
                  type="button"
                  data-selected={base === r.code}
                  onClick={() => chooseResult(r.code)}
                  className={cn(
                    'flex min-h-16 flex-col items-center justify-center rounded-lg border-2 bg-card px-2 py-2 text-center transition-colors',
                    GROUP_STYLE[group]
                  )}
                >
                  <span className="font-display text-base font-bold uppercase leading-tight">{r.label}</span>
                  <span className="text-[11px] leading-tight opacity-75">{r.hint}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 2. Detalles: solo aparecen después de elegir */}
      {def && (
        <div className="space-y-4 rounded-lg border-2 border-dashed border-border bg-muted/40 p-4">
          {def.fielder && (
            <div>
              <p className="mb-1.5 text-sm font-medium">
                ¿Quién la fildeó? <span className="text-muted-foreground">(opcional)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {FIELDERS.map((f) => (
                  <Chip
                    key={f.n}
                    selected={fielder === f.n}
                    onClick={() => setFielder(fielder === f.n ? undefined : f.n)}
                    className="min-w-11 px-2"
                  >
                    {f.pos}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          {mode === 'new' && runnerOptions.length > 0 && (
            <div>
              <p className="mb-1.5 text-sm font-medium">¿Quién anotó carrera en esta jugada?</p>
              <div className="flex flex-wrap gap-1.5">
                {runnerOptions.map((r) => (
                  <Chip key={r.atBatId} selected={runnersScored.includes(r.atBatId)} onClick={() => toggleRunner(r.atBatId)}>
                    {runnersScored.includes(r.atBatId) ? '✓ ' : ''}
                    {r.label}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
            <div>
              <p className="mb-1.5 text-sm font-medium">Carreras impulsadas (CI)</p>
              <Stepper
                label="carreras impulsadas"
                value={rbis}
                onChange={(v) => {
                  setRbiTouched(true);
                  setRbis(v);
                }}
                max={4}
              />
            </div>

            {mode === 'edit' && (
              <>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[var(--win)]"
                    checked={effectiveBatterScored}
                    disabled={isHomeRun}
                    onChange={(e) => setBatterScored(e.target.checked)}
                  />
                  Este bateador anotó carrera
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[var(--leather)]"
                    checked={stolenBase}
                    onChange={(e) => setStolenBase(e.target.checked)}
                  />
                  Robó base
                </label>
              </>
            )}
          </div>
          {isHomeRun && mode === 'new' && (
            <p className="text-sm text-muted-foreground">El jonrón cuenta la carrera del bateador automáticamente.</p>
          )}
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
            Cancelar
          </Button>
        )}
        <Button
          type="button"
          size="lg"
          disabled={!def || saving}
          onClick={() =>
            onSubmit({
              code: buildResultCode(base, fielder),
              rbis,
              batterScored: effectiveBatterScored,
              runnersScored,
              stolenBase,
            })
          }
          className="font-display uppercase tracking-wider"
        >
          {saving ? 'Guardando...' : def ? `Guardar: ${def.label}` : 'Elige qué hizo el bateador'}
        </Button>
      </div>
    </div>
  );
}
