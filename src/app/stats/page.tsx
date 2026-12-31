// src/app/stats/page.tsx
// Estadísticas de la temporada: equipo, líderes, tabla de bateo y récord
// contra cada rival. Todo se calcula desde las jugadas del scorecard.
import { CountUp } from '@/components/CountUp';
import { errorsByPlayer } from '@/lib/defense';
import { mvpCounts, seasonRecords } from '@/lib/awards';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Crown, Swords, Table2 } from 'lucide-react';
import { TeamStatsChart } from '@/components/TeamStatsChart';
import { TeamRunsChart } from '@/components/TrendCharts';
import { IconBadge } from '@/components/IconBadge';
import { BaseballIcon, BatIcon } from '@/components/icons/baseball';
import { SeasonSelect } from '@/components/SeasonSelect';
import { qualifyingAtBats } from '@/lib/batting';
import { formatRate } from '@/lib/pitching';
import { loadSeasonData } from '@/lib/season-data';
import {
  battingByPlayer,
  formatAverage,
  formatRecord,
  ops,
  playerAttendance,
  recordVsOpponents,
  teamSummary,
  winPct,
  type BattingStats,
} from '@/lib/team-stats';
import { cn } from '@/lib/utils';
import type { PlayerDB } from '@/types';

export const dynamic = 'force-dynamic';

const RANK_STYLE = ['bg-gold text-gold-foreground', 'bg-leather text-leather-foreground', 'bg-clay text-clay-foreground'];

function LeaderList({
  rows,
  players,
  value,
  unit,
  empty,
}: {
  rows: BattingStats[];
  players: PlayerDB[];
  value: (s: BattingStats) => string | number;
  unit: (s: BattingStats) => string;
  empty: string;
}) {
  if (rows.length === 0) return <p className="py-8 text-center text-muted-foreground">{empty}</p>;
  // La barra de cada líder se llena en proporción al primer lugar
  const numeric = (s: BattingStats) => parseFloat(String(value(s))) || 0;
  const best = Math.max(...rows.map(numeric), 0);
  return (
    <div className="stagger space-y-2">
      {rows.map((stat, index) => {
        const player = players.find((p) => p.id === stat.player_id);
        const share = best > 0 ? numeric(stat) / best : 0;
        return (
          <Link key={stat.player_id} href={`/players/${stat.player_id}`} className="group block">
            <div className="flex items-center gap-4 rounded-xl border-2 border-transparent p-3 transition-colors hover:border-primary hover:bg-primary/10">
              <div
                className={cn(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-black',
                  RANK_STYLE[index] ?? 'bg-muted text-foreground'
                )}
              >
                {index + 1}
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-leather font-bold text-leather-foreground">
                  {player?.number}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-bold transition-colors group-hover:text-primary">{player?.name}</p>
                  <p className="text-sm text-muted-foreground">{player?.position}</p>
                  <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-muted sm:w-40" aria-hidden>
                    <div
                      className="leader-bar h-full rounded-full bg-primary"
                      style={{ transform: `scaleX(${share})`, animationDelay: `${index * 60}ms` }}
                    />
                  </div>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-3xl font-black text-primary">{value(stat)}</p>
                <p className="text-xs text-muted-foreground">{unit(stat)}</p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

function TeamCard({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="scoreboard-panel border-4 border-leather shadow-lg">
      <CardContent className="pt-6">
        <p className="font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">{label}</p>
        <p className="font-scoreboard scoreboard-glow mt-1 text-4xl">
          <CountUp value={value} />
        </p>
        {note && <p className="mt-1 text-sm text-scoreboard-muted">{note}</p>}
      </CardContent>
    </Card>
  );
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ temporada?: string }> }) {
  const { temporada } = await searchParams;
  const data = await loadSeasonData(temporada);
  const { players, games, atBats, pitching, attendance, fieldingErrors } = data;
  const errorCounts = errorsByPlayer(fieldingErrors);
  const playedGames = games.filter((g) => g.result !== null).length;

  const team = teamSummary(games, atBats, pitching);
  const batting = battingByPlayer(
    players.map((p) => p.id),
    atBats
  );
  const appeared = batting.filter((s) => s.at_bats + s.walks > 0 || s.runs > 0);
  const minAtBats = qualifyingAtBats(team.gamesPlayed);
  const qualified = appeared.filter((s) => s.at_bats >= minAtBats);
  const top = (list: BattingStats[], value: (s: BattingStats) => number) =>
    [...list].filter((s) => value(s) > 0).sort((a, b) => value(b) - value(a)).slice(0, 10);

  // Tabla: primero los que califican (por promedio), luego el resto por turnos
  const table = [
    ...[...qualified].sort((a, b) => b.batting_average - a.batting_average),
    ...appeared.filter((s) => s.at_bats < minAtBats).sort((a, b) => b.at_bats - a.at_bats),
  ];
  const opponents = recordVsOpponents(games);
  const records = seasonRecords(games, atBats, pitching);
  const mvpRanking = [...mvpCounts(games, atBats, pitching)].sort((a, b) => b[1] - a[1]).slice(0, 5);
  // Juegos terminados, del primero al último, para la gráfica de carreras
  const runsByGame = games
    .filter((g) => g.result !== null)
    .sort((x, y) => x.date.localeCompare(y.date) || x.id - y.id)
    .map((g) => ({
      label: new Date(`${g.date}T00:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }),
      opponent: g.opponent,
      runsFor: g.score_us ?? 0,
      runsAgainst: g.score_them ?? 0,
      result: g.result as 'W' | 'L' | 'T',
    }));
  const b = team.batting;

  return (
    <div className="min-h-screen">
      <div className="container mx-auto space-y-8 px-4 py-8">
        {/* Encabezado */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <IconBadge tone="clay" size="md">
              <BatIcon />
            </IconBadge>
            <div>
              <h1 className="text-3xl font-black text-foreground dark:text-white">Estadísticas</h1>
              <p className="text-muted-foreground">{data.seasonLabel}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SeasonSelect seasons={data.seasons} season={data.season} basePath="/stats" />
            <Button asChild className="gap-2 font-display uppercase tracking-wider">
              <Link href={`/stats/pitchers?temporada=${data.season}`}>
                <BaseballIcon />
                Pitcheo
              </Link>
            </Button>
          </div>
        </div>

        {/* Equipo */}
        <section className="space-y-4">
          <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TeamCard
              label="Récord"
              value={formatRecord(team.record)}
              note={`${formatAverage(winPct(team.record))} de ganados · ${team.gamesPlayed} juegos`}
            />
            <TeamCard
              label="Carreras"
              value={`${team.runsFor}-${team.runsAgainst}`}
              note={`A favor y en contra · diferencia ${team.runDiff > 0 ? '+' : ''}${team.runDiff}`}
            />
            <TeamCard
              label="Bateo del equipo"
              value={formatAverage(b.batting_average)}
              note={`OBP ${formatAverage(b.on_base_percentage)} · SLG ${formatAverage(b.slugging_percentage)} · OPS ${formatAverage(ops(b))}`}
            />
            <TeamCard
              label="Pitcheo del equipo"
              value={formatRate(team.era)}
              note={`ERA · WHIP ${formatRate(team.whip)} · ${team.pitching.strikeouts} ponches`}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['De local', formatRecord(team.home)],
              ['De visitante', formatRecord(team.away)],
              ['Carreras por juego', team.runsPerGame.toFixed(1)],
              ['Permitidas por juego', team.runsAgainstPerGame.toFixed(1)],
              ['Errores', String(fieldingErrors.length)],
              ['Errores por juego', playedGames > 0 ? (fieldingErrors.length / playedGames).toFixed(1) : '-'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-muted p-4 text-center">
                <p className="font-scoreboard text-2xl">{value}</p>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </section>

        {runsByGame.length > 0 && (
          <Card className="border-0 bg-card shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl">Carreras por juego</CardTitle>
              <CardDescription>A favor y en contra en cada juego terminado</CardDescription>
            </CardHeader>
            <CardContent>
              <TeamRunsChart points={runsByGame} />
            </CardContent>
          </Card>
        )}

        {qualified.length > 0 && <TeamStatsChart playerStats={qualified} players={players} />}

        {/* Líderes */}
        <Card className="border-0 bg-card shadow-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <IconBadge tone="gold" size="sm">
                <Crown />
              </IconBadge>
              <div>
                <CardTitle className="text-2xl">Líderes</CardTitle>
                <CardDescription>
                  Top 10 por categoría. Promedio y OPS piden {minAtBats}+ turnos al bat (2 por juego del equipo).
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="avg" className="w-full">
              <TabsList className="grid h-auto w-full grid-cols-3 bg-muted sm:grid-cols-6">
                <TabsTrigger value="avg">Promedio</TabsTrigger>
                <TabsTrigger value="ops">OPS</TabsTrigger>
                <TabsTrigger value="hr">Jonrones</TabsTrigger>
                <TabsTrigger value="rbi">Impulsadas</TabsTrigger>
                <TabsTrigger value="r">Carreras</TabsTrigger>
                <TabsTrigger value="sb">Robos</TabsTrigger>
              </TabsList>
              <TabsContent value="avg" className="mt-6">
                <LeaderList
                  rows={top(qualified, (s) => s.batting_average)}
                  players={players}
                  value={(s) => formatAverage(s.batting_average)}
                  unit={(s) => `${s.hits}-${s.at_bats}`}
                  empty={`Todavía nadie tiene ${minAtBats} turnos al bat.`}
                />
              </TabsContent>
              <TabsContent value="ops" className="mt-6">
                <LeaderList
                  rows={top(qualified, ops)}
                  players={players}
                  value={(s) => formatAverage(ops(s))}
                  unit={(s) => `OBP ${formatAverage(s.on_base_percentage)} · SLG ${formatAverage(s.slugging_percentage)}`}
                  empty={`Todavía nadie tiene ${minAtBats} turnos al bat.`}
                />
              </TabsContent>
              <TabsContent value="hr" className="mt-6">
                <LeaderList rows={top(appeared, (s) => s.home_runs)} players={players} value={(s) => s.home_runs} unit={() => 'HR'} empty="Nadie ha conectado jonrón." />
              </TabsContent>
              <TabsContent value="rbi" className="mt-6">
                <LeaderList rows={top(appeared, (s) => s.rbi)} players={players} value={(s) => s.rbi} unit={() => 'CI'} empty="Nadie ha impulsado carreras." />
              </TabsContent>
              <TabsContent value="r" className="mt-6">
                <LeaderList rows={top(appeared, (s) => s.runs)} players={players} value={(s) => s.runs} unit={() => 'C'} empty="Nadie ha anotado carreras." />
              </TabsContent>
              <TabsContent value="sb" className="mt-6">
                <LeaderList rows={top(appeared, (s) => s.stolen_bases)} players={players} value={(s) => s.stolen_bases} unit={() => 'BR'} empty="Nadie ha robado base." />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Premios */}
        {(records.length > 0 || mvpRanking.length > 0) && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {mvpRanking.length > 0 && (
              <Card className="border-0 bg-card shadow-xl">
                <CardHeader>
                  <CardTitle className="text-2xl">Jugador del juego</CardTitle>
                  <CardDescription>Cuántas veces fue el mejor del juego</CardDescription>
                </CardHeader>
                <CardContent>
                  <ol className="space-y-2">
                    {mvpRanking.map(([playerId, n], i) => {
                      const player = players.find((p) => p.id === playerId);
                      return (
                        <li key={playerId} className="flex items-center justify-between rounded-lg bg-muted px-4 py-2">
                          <Link href={`/players/${playerId}`} className="font-semibold hover:text-primary hover:underline">
                            {i === 0 && '🏆 '}#{player?.number} {player?.name}
                          </Link>
                          <span className="font-scoreboard text-xl">{n}</span>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Puntos del juego: bases totales + carreras + impulsadas + bases por bolas + robos. Al pitcher: 1 por inning,
                    medio por ponche, menos 1 por carrera limpia y 2 si ganó.
                  </p>
                </CardContent>
              </Card>
            )}
            {records.length > 0 && (
              <Card className="border-0 bg-card shadow-xl">
                <CardHeader>
                  <CardTitle className="text-2xl">Récords de la temporada</CardTitle>
                  <CardDescription>Lo mejor en un solo juego</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {records.map((r) => {
                      const player = players.find((p) => p.id === r.playerId);
                      return (
                        <li key={r.label} className="flex items-center justify-between gap-3 rounded-lg bg-muted px-4 py-2">
                          <div className="min-w-0">
                            <p className="text-xs uppercase tracking-wider text-muted-foreground">{r.label}</p>
                            <Link href={`/players/${r.playerId}`} className="font-semibold hover:text-primary hover:underline">
                              #{player?.number} {player?.name}
                            </Link>
                            {r.game && <span className="text-sm text-muted-foreground"> vs {r.game.opponent}</span>}
                          </div>
                          <span className="font-scoreboard text-2xl">{r.value}</span>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Tabla completa */}
        <Card className="shadow-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <IconBadge tone="leather" size="sm">
                <Table2 />
              </IconBadge>
              <div>
                <CardTitle className="text-2xl">Bateo de todos</CardTitle>
                <CardDescription>Primero los que califican, por promedio</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {table.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Todavía no hay turnos anotados en esta temporada.</p>
            ) : (
              <>
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="pb-2 text-left font-medium">Jugador</th>
                      {['J', 'VB', 'C', 'H', '2B', '3B', 'HR', 'CI', 'BB', 'K', 'BR', 'AVG', 'OBP', 'SLG', 'OPS', 'E', 'Asist.'].map((h) => (
                        <th key={h} className="pb-2 text-center font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.map((s) => {
                      const player = players.find((p) => p.id === s.player_id)!;
                      const att = playerAttendance(s.player_id, attendance);
                      const isQualified = s.at_bats >= minAtBats;
                      return (
                        <tr key={s.player_id} className={cn('border-t', !isQualified && 'text-muted-foreground')}>
                          <td className="py-2.5">
                            <Link href={`/players/${player.id}`} className="font-semibold hover:text-primary hover:underline">
                              #{player.number} {player.name}
                            </Link>
                          </td>
                          {[
                            s.games_played,
                            s.at_bats,
                            s.runs,
                            s.hits,
                            s.doubles,
                            s.triples,
                            s.home_runs,
                            s.rbi,
                            s.walks,
                            s.strikeouts,
                            s.stolen_bases,
                            formatAverage(s.batting_average),
                            formatAverage(s.on_base_percentage),
                            formatAverage(s.slugging_percentage),
                            formatAverage(ops(s)),
                            errorCounts.get(s.player_id) ?? 0,
                            att.pct === null ? '-' : `${Math.round(att.pct * 100)}%`,
                          ].map((v, i) => (
                            <td key={i} className="py-2.5 text-center font-scoreboard">
                              {v}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-muted-foreground">
                  J = juegos · VB = veces al bat · C = carreras anotadas · CI = carreras impulsadas · BB = bases por bolas · K =
                  ponches · BR = bases robadas · OPS = OBP + SLG · E = errores a la defensa · Asist. = de los juegos en que se pasó lista, a cuántos vino.
                  En gris, los que aún no tienen {minAtBats} turnos.
                </p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Contra cada rival */}
        <Card className="shadow-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <IconBadge tone="clay" size="sm">
                <Swords />
              </IconBadge>
              <div>
                <CardTitle className="text-2xl">Contra cada rival</CardTitle>
                <CardDescription>Récord y carreras a favor y en contra</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {opponents.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Todavía no hay juegos terminados en esta temporada.</p>
            ) : (
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="pb-2 text-left font-medium">Rival</th>
                    {['J', 'Récord', 'CF', 'CC', 'Dif.'].map((h) => (
                      <th key={h} className="pb-2 text-center font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {opponents.map((o) => {
                    const diff = o.runsFor - o.runsAgainst;
                    return (
                      <tr key={o.opponent} className="border-t">
                        <td className="py-2.5 font-semibold">{o.opponent}</td>
                        <td className="py-2.5 text-center font-scoreboard">{o.games}</td>
                        <td className="py-2.5 text-center font-scoreboard">{formatRecord(o)}</td>
                        <td className="py-2.5 text-center font-scoreboard">{o.runsFor}</td>
                        <td className="py-2.5 text-center font-scoreboard">{o.runsAgainst}</td>
                        <td className={cn('py-2.5 text-center font-scoreboard', diff > 0 && 'text-win', diff < 0 && 'text-loss')}>
                          {diff > 0 ? `+${diff}` : diff}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            <p className="mt-3 text-xs text-muted-foreground">CF = carreras a favor · CC = carreras en contra</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
