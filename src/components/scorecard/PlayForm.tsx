// src/components/scorecard/PlayForm.tsx
// Elegir qué hizo el bateador en dos pasos guiados (¿hit, out o llegó a base
// sin hit? → cuál) y los detalles de la jugada, en lenguaje simple.
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  FIELDERS,
  RESULTS,
  buildResultCode,
  getResultDef,
  type ResultGroup,
} from '@/lib/scorecard';
import { Chip, Stepper } from './controls';
import { ArrowLeft, Check } from 'lucide-react';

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

/** Paso 1: la pregunta grande, en palabras de cualquiera */
const GROUP_CHOICES: { group: ResultGroup; title: string; examples: string; style: string }[] = [
  {
    group: 'hit',
    title: 'Le pegó y llegó a base',
    examples: 'Hit: sencillo, doble, triple o jonrón',
    style: 'border-win bg-win/10 hover:bg-win/20',
  },
  {
    group: 'out',
    title: 'Fue out',
    examples: 'Ponche, elevado, rola, línea...',
    style: 'border-foreground/30 bg-muted/60 hover:bg-muted',
  },
  {
    group: 'onbase',
    title: 'Llegó a base sin hit',
    examples: 'Base por bolas, golpeado, error...',
    style: 'border-leather bg-leather/10 hover:bg-leather/20',
  },
];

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
  const [group, setGroup] = useState<ResultGroup | null>(getResultDef(start.base)?.group ?? null);
  const [editingRbis, setEditingRbis] = useState(false);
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

  const backToGroups = () => {
    setGroup(null);
    setBase('');
    setFielder(undefined);
    if (!rbiTouched) setRbis(0);
  };

  return (
    <div className="space-y-5">
      {/* Paso 1: ¿qué pasó, a grandes rasgos? */}
      {!group && (
        <div>
          <p className="mb-2 text-lg font-semibold">¿Qué pasó con este bateador?</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {GROUP_CHOICES.map((choice) => (
              <button
                key={choice.group}
                type="button"
                onClick={() => setGroup(choice.group)}
                className={cn(
                  'flex min-h-24 flex-col items-start justify-center rounded-xl border-2 px-4 py-3 text-left transition-colors',
                  choice.style
                )}
              >
                <span className="font-display text-xl font-bold uppercase leading-tight">{choice.title}</span>
                <span className="mt-1 text-sm text-muted-foreground">{choice.examples}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Paso 2: ¿cuál exactamente? */}
      {group && (
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={backToGroups}>
              <ArrowLeft className="h-4 w-4" />
              Atrás
            </Button>
            <p className="text-lg font-semibold">{GROUP_CHOICES.find((c) => c.group === group)?.title}: ¿cuál?</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {RESULTS.filter((r) => r.group === group).map((r) => (
              <button
                key={r.code}
                type="button"
                data-selected={base === r.code}
                onClick={() => chooseResult(r.code)}
                aria-pressed={base === r.code}
                className={cn(
                  'flex min-h-20 flex-col items-center justify-center rounded-lg border-2 bg-card px-2 py-2 text-center transition-colors',
                  GROUP_STYLE[group]
                )}
              >
                <span className="font-display text-lg font-bold uppercase leading-tight">{r.label}</span>
                <span className="text-xs leading-tight opacity-75">{r.hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2. Detalles: solo aparecen después de elegir */}
      {def && (
        <div className="space-y-4 rounded-lg border-2 border-dashed border-border bg-muted/40 p-4">
          {def.fielder && (
            <div>
              <p className="mb-1.5 text-sm font-medium">
                ¿Quién de ellos la agarró? <span className="text-muted-foreground">(opcional, puedes saltarlo)</span>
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
              <p className="mb-1.5 text-sm font-medium">
                ¿Alguno de los que estaban en base llegó a home en esta jugada? <span className="text-muted-foreground">(toca a los que anotaron)</span>
              </p>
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
              <p className="mb-1.5 text-sm font-medium">
                Carreras impulsadas: <span className="font-scoreboard text-base">{rbis}</span>{' '}
                <span className="font-normal text-muted-foreground">(las carreras que entraron gracias a su batazo)</span>
              </p>
              {editingRbis || mode === 'edit' ? (
                <Stepper
                  label="carreras impulsadas"
                  value={rbis}
                  onChange={(v) => {
                    setRbiTouched(true);
                    setRbis(v);
                  }}
                  max={4}
                />
              ) : (
                <button type="button" className="text-sm font-medium text-primary underline" onClick={() => setEditingRbis(true)}>
                  Se calculan solas. Cambiar
                </button>
              )}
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
          className="min-h-14 font-display text-lg uppercase tracking-wider sm:min-w-64"
        >
          {saving ? (
            'Guardando...'
          ) : def ? (
            <>
              <Check className="mr-1.5 h-5 w-5" />
              Guardar: {def.label}
            </>
          ) : group ? (
            'Elige una opción de arriba'
          ) : (
            'Elige qué pasó'
          )}
        </Button>
      </div>
    </div>
  );
}
