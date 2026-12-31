// src/components/scorecard/LiveDiamond.tsx
// El campo en vivo: bases ocupadas, outs, entrada, marcador y quién está al
// bat (o lanzando). Para quien sigue el juego y para el anotador.
import { gameSituation, type GameSituation } from '@/lib/diamond';
import { activePlayerAt, nextBattingOrder, totalRuns, type AtBat, type LineupEntry, type ScorePlayer, type Substitution } from '@/lib/scorecard';
import { pitchingLine, type PitchingEvent } from '@/lib/pitching';
import { cn } from '@/lib/utils';
import { FlipNumber } from '@/components/FlipNumber';

// Bases en coordenadas del dibujo (home abajo): 1ª derecha, 2ª arriba, 3ª izquierda
const BASES = [
  { x: 150, y: 100, label: '1ª', labelX: 172, anchor: 'start' as const },
  { x: 100, y: 50, label: '2ª', labelX: 100, anchor: 'middle' as const },
  { x: 50, y: 100, label: '3ª', labelX: 28, anchor: 'end' as const },
];

function Field({ situation, runnerName }: { situation: GameSituation; runnerName: (id: number) => string | null }) {
  return (
    <svg viewBox="-45 0 290 170" className="h-auto w-full max-w-[320px]" role="img" aria-label={describeBases(situation)}>
      {/* Pasto y tierra del diamante */}
      <path d="M100 168 L190 78 A127 127 0 0 0 10 78 Z" fill="oklch(0.42 0.1 150)" opacity="0.55" />
      <path d="M100 150 L150 100 L100 50 L50 100 Z" fill="oklch(0.55 0.09 60)" opacity="0.55" />
      <path d="M100 150 L150 100 L100 50 L50 100 Z" fill="none" stroke="oklch(1 0 0 / 55%)" strokeWidth="2" />
      {/* Montículo */}
      <circle cx="100" cy="100" r="7" fill="oklch(0.6 0.08 60)" opacity="0.8" />
      {/* Home */}
      <path d="M93 146 L107 146 L107 152 L100 158 L93 152 Z" fill="#fbf3e1" />

      {BASES.map((base, i) => {
        const runner = situation.bases[i];
        const on = runner !== null;
        const name = on && runner > 0 ? runnerName(runner) : null;
        return (
          <g key={base.label}>
            <rect
              x={base.x - 9}
              y={base.y - 9}
              width="18"
              height="18"
              rx="2"
              transform={`rotate(45 ${base.x} ${base.y})`}
              className="diamond-base"
              data-on={on}
              fill={on ? '#f3c94f' : '#fbf3e1'}
              stroke={on ? '#fff3c4' : 'oklch(0 0 0 / 25%)'}
              strokeWidth="2"
              style={on ? { filter: 'drop-shadow(0 0 6px #f3c94f)' } : undefined}
            />
            <text
              x={base.labelX}
              y={i === 1 ? base.y - 18 : base.y + 4}
              textAnchor={base.anchor}
              className="diamond-runner fill-current text-[11px] font-semibold"
              data-on={!!name}
            >
              {name ?? ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function describeBases(s: GameSituation) {
  const names = ['primera', 'segunda', 'tercera'];
  const occupied = names.filter((_, i) => s.bases[i] !== null);
  if (occupied.length === 0) return 'Bases vacías';
  if (occupied.length === 3) return 'Casa llena';
  return `Corredor en ${occupied.join(' y ')}`;
}

function OutsLights({ outs }: { outs: number }) {
  return (
    <div className="flex gap-1.5" aria-label={`${outs} ${outs === 1 ? 'out' : 'outs'}`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          data-on={i < outs}
          className={cn(
            'out-light h-4 w-4 rounded-full border-2',
            i < outs ? 'border-loss bg-loss shadow-[0_0_10px] shadow-loss/70' : 'border-scoreboard-muted/50 bg-transparent'
          )}
        />
      ))}
    </div>
  );
}

export function LiveDiamond({
  atBats,
  pitching,
  lineup,
  substitutions,
  players,
  opponent,
  weBatFirst,
  side,
}: {
  atBats: AtBat[];
  pitching: PitchingEvent[];
  lineup: LineupEntry[];
  substitutions: Substitution[];
  players: ScorePlayer[];
  opponent: string;
  weBatFirst: boolean;
  /** Lo que eligió el anotador; quien solo ve lo deduce de las jugadas */
  side?: 'us' | 'them';
}) {
  const situation = gameSituation(atBats, pitching, weBatFirst, side);
  const ourRuns = totalRuns(atBats);
  const theirRuns = pitchingLine(pitching).runs;

  const runnerName = (atBatId: number) => {
    const ab = atBats.find((a) => a.id === atBatId);
    const p = ab && (ab.player ?? players.find((pl) => pl.id === ab.player_id));
    return p ? `#${p.number} ${p.name.split(' ')[0]}` : null;
  };

  // Al bat (nosotros) o lanzando (cuando batea el rival)
  let focus: string | null = null;
  if (situation.battingSide === 'us' && lineup.length > 0) {
    const batter = activePlayerAt(lineup, substitutions, nextBattingOrder(atBats, lineup.length), situation.inning);
    if (batter) focus = `Al bat: #${batter.number} ${batter.name}`;
  } else if (situation.battingSide === 'them') {
    const last = [...pitching].sort((a, b) => b.id - a.id)[0];
    const pitcher = last ? players.find((p) => p.id === last.player_id) : undefined;
    if (pitcher) focus = `Lanzando: #${pitcher.number} ${pitcher.name}`;
  }

  const teams = [
    { name: 'Atléticos', runs: ourRuns, batting: situation.battingSide === 'us', ours: true },
    { name: opponent, runs: theirRuns, batting: situation.battingSide === 'them', ours: false },
  ];
  if (!weBatFirst) teams.reverse();

  return (
    <section className="scoreboard-panel overflow-hidden rounded-xl border-4 border-leather" aria-label="Situación del juego">
      <div className="grid items-center gap-4 p-4 sm:grid-cols-[1fr_auto] sm:p-5">
        <div className="space-y-4">
          {/* Marcador */}
          <div className="space-y-1.5">
            {teams.map((t) => (
              <div key={t.name} className="flex items-center justify-between gap-3">
                <span className={cn('flex min-w-0 items-center gap-2 font-display text-lg uppercase tracking-wider', t.ours && 'text-gold')}>
                  <span
                    className={cn('h-2.5 w-2.5 shrink-0 rounded-full transition-opacity duration-200', t.batting ? 'bg-gold opacity-100' : 'opacity-0')}
                    aria-hidden
                  />
                  <span className="truncate">{t.name}</span>
                  {t.batting && <span className="sr-only">(al bat)</span>}
                </span>
                <FlipNumber value={t.runs} className="font-scoreboard scoreboard-glow text-4xl leading-none" />
              </div>
            ))}
          </div>

          {/* Entrada y outs */}
          <div className="flex items-center justify-between gap-4 border-t border-scoreboard-line pt-3">
            <p className="font-display text-sm uppercase tracking-[0.25em] text-scoreboard-muted">
              {situation.half === 'alta' ? '▲ Alta' : '▼ Baja'} <span className="font-scoreboard text-2xl text-scoreboard-foreground">{situation.inning}ª</span>
            </p>
            <OutsLights outs={situation.outs} />
          </div>

          {focus && <p className="truncate text-sm font-semibold">{focus}</p>}
        </div>

        <div className="flex justify-center text-scoreboard-foreground">
          <Field situation={situation} runnerName={runnerName} />
        </div>
      </div>
    </section>
  );
}
