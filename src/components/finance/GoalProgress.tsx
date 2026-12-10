// src/components/finance/GoalProgress.tsx
// Barra de avance de una meta: cuánto se juntó, cuánto falta y si ya se cubrió.
import { cn } from '@/lib/utils';
import { formatMoney } from '@/lib/finance';

export function GoalProgress({
  raised,
  goal,
  size = 'md',
}: {
  raised: number;
  goal: number;
  size?: 'md' | 'lg';
}) {
  const percent = goal > 0 ? (raised / goal) * 100 : 0;
  const remaining = Math.max(0, goal - raised);
  const surplus = Math.max(0, raised - goal);
  const reached = goal > 0 && raised >= goal;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <p className={cn('font-scoreboard', size === 'lg' ? 'text-4xl md:text-5xl' : 'text-2xl')}>
          {formatMoney(raised)}
          <span className={cn('text-muted-foreground', size === 'lg' ? 'text-xl md:text-2xl' : 'text-base')}>
            {' '}
            de {formatMoney(goal)}
          </span>
        </p>
        <p className={cn('font-display font-semibold uppercase tracking-wider', reached ? 'text-win' : 'text-clay')}>
          {reached
            ? surplus > 0
              ? `¡Meta cumplida! +${formatMoney(surplus)} de sobra`
              : '¡Meta cumplida!'
            : `Faltan ${formatMoney(remaining)}`}
        </p>
      </div>

      <div
        className={cn('relative w-full overflow-hidden rounded-full bg-muted', size === 'lg' ? 'h-6' : 'h-4')}
        role="progressbar"
        aria-valuenow={Math.round(Math.min(percent, 100))}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Avance de la meta"
      >
        <div
          className={cn('h-full rounded-full transition-all duration-700', reached ? 'bg-win' : 'field-texture')}
          style={{ width: `${Math.min(percent, 100)}%` }}
        />
        {/* Marcas de 25%, 50% y 75% como líneas de cal */}
        {[25, 50, 75].map((mark) => (
          <span key={mark} className="absolute inset-y-0 w-px bg-background/60" style={{ left: `${mark}%` }} aria-hidden="true" />
        ))}
      </div>
      <p className="text-right text-xs font-semibold text-muted-foreground">{Math.floor(percent)}%</p>
    </div>
  );
}
