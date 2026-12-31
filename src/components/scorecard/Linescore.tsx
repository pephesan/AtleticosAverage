// src/components/scorecard/Linescore.tsx
// Pizarra del juego: carreras de cada equipo por inning, más carreras y hits
// totales y nuestros errores. El visitante va arriba, como en el estadio.
import { linescore, type LinescoreRow, type SeasonAtBat } from '@/lib/team-stats';
import type { PitchingEvent } from '@/lib/pitching';
import { cn } from '@/lib/utils';
import { FlipNumber } from '@/components/FlipNumber';

export function Linescore({
  atBats,
  pitching,
  opponent,
  weBatFirst,
  theirFinalRuns,
  errors,
}: {
  atBats: SeasonAtBat[];
  pitching: PitchingEvent[];
  opponent: string;
  weBatFirst: boolean;
  /** Carreras finales del rival si no se anotó su pitcheo */
  theirFinalRuns?: number | null;
  /** Errores de nuestra defensa (los del rival no se anotan) */
  errors?: number;
}) {
  if (atBats.length === 0 && pitching.length === 0) return null;
  const board = linescore(atBats, pitching);
  const them: LinescoreRow =
    pitching.length === 0 && theirFinalRuns != null ? { ...board.them, totalRuns: theirFinalRuns } : board.them;

  const rows = [
    { name: 'Atléticos', row: board.us, ours: true },
    { name: opponent, row: them, ours: false },
  ];
  if (!weBatFirst) rows.reverse();

  return (
    <div className="scoreboard-panel overflow-x-auto rounded-lg border-4 border-leather">
      <table className="w-full min-w-[520px] font-scoreboard">
        <thead>
          <tr className="text-xs text-scoreboard-muted">
            <th className="px-3 py-2 text-left font-normal uppercase tracking-widest">Equipo</th>
            {Array.from({ length: board.innings }, (_, i) => (
              <th key={i} className="w-8 py-2 text-center font-normal">
                {i + 1}
              </th>
            ))}
            <th className="w-10 border-l border-scoreboard-line py-2 text-center font-normal">C</th>
            <th className="w-10 py-2 text-center font-normal">H</th>
            {errors !== undefined && <th className="w-10 py-2 text-center font-normal">E</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ name, row, ours }) => (
            <tr key={name} className="border-t border-scoreboard-line">
              <td className={cn('max-w-[10rem] truncate px-3 py-2 font-display text-sm uppercase tracking-wider', ours && 'text-gold')}>
                {name}
              </td>
              {row.runs.map((runs, i) => (
                <td key={i} className="py-2 text-center text-lg">
                  {runs ?? ''}
                </td>
              ))}
              <td className="scoreboard-glow border-l border-scoreboard-line py-2 text-center text-xl">
                <FlipNumber value={row.totalRuns} />
              </td>
              <td className="py-2 text-center text-lg">{ours || pitching.length > 0 ? row.hits : '-'}</td>
              {errors !== undefined && <td className="py-2 text-center text-lg">{ours ? errors : '-'}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
