// src/components/TrendCharts.tsx
// Tendencias: promedio de un jugador juego a juego y carreras del equipo por juego.
// Colores de la paleta validada (azul = nosotros, naranja = rival), con etiquetas
// y tabla para que nunca dependa solo del color.
'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';

const SERIES_VARS =
  '[--series-1:#257de0] [--series-2:#f47230] dark:[--series-1:#338ced] dark:[--series-2:#e76624]';

const axisTick = { fill: 'var(--muted-foreground)', fontSize: 12 };

const formatAvg = (v: number) => (v >= 1 ? v.toFixed(3) : v.toFixed(3).replace(/^0/, ''));

function TooltipBox({ title, lines }: { title: string; lines: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-md border bg-card px-3 py-2 text-sm shadow-md">
      <p className="mb-1 font-semibold">{title}</p>
      {lines.map((l) => (
        <p key={l.label} className="flex items-center gap-2">
          {l.color && <span className="h-2.5 w-2.5 rounded-sm" style={{ background: l.color }} aria-hidden />}
          <span className="text-muted-foreground">{l.label}</span>
          <span className="ml-auto font-scoreboard">{l.value}</span>
        </p>
      ))}
    </div>
  );
}

export interface PlayerTrendPoint {
  label: string;
  opponent: string;
  /** Promedio acumulado después de ese juego */
  avg: number;
  hits: number;
  atBats: number;
}

/** Promedio acumulado de un jugador después de cada juego */
export function PlayerTrendChart({ points }: { points: PlayerTrendPoint[] }) {
  if (points.length < 2) return null;
  const last = points[points.length - 1];

  return (
    <div className={SERIES_VARS}>
      <div className="h-64 w-full" role="img" aria-label={`Promedio juego a juego; va en ${formatAvg(last.avg)}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 16, right: 48, bottom: 4, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={formatAvg} width={44} domain={[0, 'auto']} />
            <Tooltip
              cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
              content={({ active, payload }: TooltipContentProps<number, string>) => {
                const p = active ? (payload?.[0]?.payload as PlayerTrendPoint | undefined) : undefined;
                if (!p) return null;
                return (
                  <TooltipBox
                    title={`${p.label} · ${p.opponent}`}
                    lines={[
                      { label: 'Ese juego', value: `${p.hits}-${p.atBats}` },
                      { label: 'Promedio', value: formatAvg(p.avg), color: 'var(--series-1)' },
                    ]}
                  />
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="avg"
              stroke="var(--series-1)"
              strokeWidth={2}
              dot={{ r: 4, fill: 'var(--series-1)', stroke: 'var(--card)', strokeWidth: 2 }}
              activeDot={{ r: 6, stroke: 'var(--card)', strokeWidth: 2 }}
              isAnimationActive={false}
              label={({ x, y, index }: { x?: number | string; y?: number | string; index?: number }) =>
                index === points.length - 1 ? (
                  <text x={Number(x ?? 0) + 10} y={Number(y ?? 0) + 4} fill="var(--foreground)" fontSize={13} fontWeight={600}>
                    {formatAvg(last.avg)}
                  </text>
                ) : (
                  <g />
                )
              }
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted-foreground">Ver como tabla</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-muted-foreground">
              <th className="text-left font-medium">Juego</th>
              <th className="text-center font-medium">H-VB</th>
              <th className="text-center font-medium">Promedio</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p, i) => (
              <tr key={i} className="border-t">
                <td className="py-1">
                  {p.label} · {p.opponent}
                </td>
                <td className="py-1 text-center font-scoreboard">
                  {p.hits}-{p.atBats}
                </td>
                <td className="py-1 text-center font-scoreboard">{formatAvg(p.avg)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

export interface TeamRunsPoint {
  label: string;
  opponent: string;
  runsFor: number;
  runsAgainst: number;
  result: 'W' | 'L' | 'T';
}

const RESULT_LABEL = { W: 'Ganamos', L: 'Perdimos', T: 'Empate' } as const;

/** Carreras a favor y en contra en cada juego terminado */
export function TeamRunsChart({ points }: { points: TeamRunsPoint[] }) {
  if (points.length === 0) return null;

  return (
    <div className={SERIES_VARS}>
      {/* Leyenda */}
      <div className="mb-2 flex flex-wrap gap-4 text-sm">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-[var(--series-1)]" aria-hidden />
          Atléticos
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-[var(--series-2)]" aria-hidden />
          Rival
        </span>
      </div>
      <div className="h-64 w-full" role="img" aria-label="Carreras a favor y en contra en cada juego">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} margin={{ top: 8, right: 8, bottom: 4, left: 0 }} barGap={2} barCategoryGap="30%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} allowDecimals={false} width={32} />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              content={({ active, payload }: TooltipContentProps<number, string>) => {
                const p = active ? (payload?.[0]?.payload as TeamRunsPoint | undefined) : undefined;
                if (!p) return null;
                return (
                  <TooltipBox
                    title={`${p.label} · ${p.opponent} · ${RESULT_LABEL[p.result]}`}
                    lines={[
                      { label: 'Atléticos', value: String(p.runsFor), color: 'var(--series-1)' },
                      { label: 'Rival', value: String(p.runsAgainst), color: 'var(--series-2)' },
                    ]}
                  />
                );
              }}
            />
            <Bar dataKey="runsFor" name="Atléticos" fill="var(--series-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="runsAgainst" name="Rival" fill="var(--series-2)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted-foreground">Ver como tabla</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-muted-foreground">
              <th className="text-left font-medium">Juego</th>
              <th className="text-center font-medium">Atléticos</th>
              <th className="text-center font-medium">Rival</th>
              <th className="text-center font-medium">Resultado</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p, i) => (
              <tr key={i} className="border-t">
                <td className="py-1">
                  {p.label} · {p.opponent}
                </td>
                <td className="py-1 text-center font-scoreboard">{p.runsFor}</td>
                <td className="py-1 text-center font-scoreboard">{p.runsAgainst}</td>
                <td className="py-1 text-center">{RESULT_LABEL[p.result]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
