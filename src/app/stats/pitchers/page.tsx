// src/app/stats/pitchers/page.tsx
// Apartado de pitcheo: líderes y tabla de la temporada por pitcher.
import Link from 'next/link';
import { loadSeasonData } from '@/lib/season-data';
import { SeasonSelect } from '@/components/SeasonSelect';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { IconBadge } from '@/components/IconBadge';
import { BaseballIcon } from '@/components/icons/baseball';
import {
  era,
  formatInnings,
  formatRate,
  seasonPitching,
  strikeoutsPerGame,
  whip,
  type SeasonPitching,
} from '@/lib/pitching';
import { ArrowLeft, Flame, ShieldCheck, Trophy, Target } from 'lucide-react';

export const dynamic = 'force-dynamic';

/** Outs mínimos para entrar a los líderes de ERA y WHIP (3 entradas) */
const MIN_OUTS_FOR_RATES = 9;

export default async function PitchersStatsPage({ searchParams }: { searchParams: Promise<{ temporada?: string }> }) {
  const { temporada } = await searchParams;
  const data = await loadSeasonData(temporada);
  const { players, pitching: events, games } = data;

  const playerOf = (id: number) => players.find((p) => p.id === id);
  const season = seasonPitching(events, games)
    .filter((s) => playerOf(s.playerId))
    .sort((a, b) => b.outs - a.outs || b.strikeouts - a.strikeouts);
  const qualified = season.filter((s) => s.outs >= MIN_OUTS_FOR_RATES);

  const best = <T,>(list: SeasonPitching[], value: (s: SeasonPitching) => T | null, lowerIsBetter = false) => {
    const withValue = list.filter((s) => value(s) !== null);
    if (withValue.length === 0) return null;
    return withValue.reduce((top, s) =>
      lowerIsBetter ? ((value(s) as number) < (value(top) as number) ? s : top) : (value(s) as number) > (value(top) as number) ? s : top
    );
  };

  const leaders = [
    { title: 'Mejor ERA', icon: ShieldCheck, leader: best(qualified, era, true), show: (s: SeasonPitching) => formatRate(era(s)) },
    { title: 'Más ponches', icon: Flame, leader: best(season, (s) => s.strikeouts || null), show: (s: SeasonPitching) => `${s.strikeouts} K` },
    { title: 'Más ganados', icon: Trophy, leader: best(season, (s) => s.wins || null), show: (s: SeasonPitching) => `${s.wins}-${s.losses}` },
    { title: 'Mejor WHIP', icon: Target, leader: best(qualified, whip, true), show: (s: SeasonPitching) => formatRate(whip(s)) },
  ];

  return (
    <div className="min-h-screen">
      <div className="container mx-auto space-y-8 px-4 py-8">
        {/* Encabezado */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <IconBadge tone="field" size="md">
              <BaseballIcon />
            </IconBadge>
            <div>
              <h1 className="text-3xl font-black">Pitcheo</h1>
              <p className="text-muted-foreground">Nuestros pitchers · {data.seasonLabel}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
          <SeasonSelect seasons={data.seasons} season={data.season} basePath="/stats/pitchers" />
          <Button asChild variant="outline" className="gap-2">
            <Link href={`/stats?temporada=${data.season}`}>
              <ArrowLeft className="h-4 w-4" />
              Estadísticas de bateo
            </Link>
          </Button>
          </div>
        </div>

        {season.length === 0 ? (
          <Card className="shadow-md">
            <CardContent className="py-16 text-center">
              <BaseballIcon className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
              <h2 className="mb-2 text-xl font-bold">Aún no hay pitcheo registrado</h2>
              <p className="mx-auto max-w-md text-muted-foreground">
                En el scorecard de un juego, cambia a <strong>&quot;Batea el rival&quot;</strong> y anota lo que pasa con cada
                bateador. Aquí aparecerán las estadísticas de cada pitcher.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Líderes */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {leaders.map(({ title, icon: Icon, leader, show }) => {
                const player = leader ? playerOf(leader.playerId) : undefined;
                return (
                  <Card key={title} className="scoreboard-panel border-4 border-leather shadow-lg">
                    <CardContent className="pt-6">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">{title}</p>
                        <Icon className="h-6 w-6 opacity-80" />
                      </div>
                      {leader && player ? (
                        <>
                          <p className="font-scoreboard scoreboard-glow text-4xl">{show(leader)}</p>
                          <Link href={`/players/${player.id}`} className="mt-1 block truncate font-semibold hover:underline">
                            #{player.number} {player.name}
                          </Link>
                        </>
                      ) : (
                        <p className="mt-2 text-sm text-scoreboard-muted">
                          {title.includes('ERA') || title.includes('WHIP') ? 'Nadie con 3+ entradas todavía' : 'Sin datos'}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Tabla de la temporada */}
            <Card className="shadow-xl">
              <CardHeader>
                <CardTitle className="text-2xl">{data.seasonLabel}</CardTitle>
                <CardDescription>Ordenados por entradas lanzadas</CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="pb-2 text-left font-medium">Pitcher</th>
                      {['J', 'G-P', 'IP', 'H', 'C', 'CL', 'BB', 'K', 'HR', 'ERA', 'WHIP', 'K/9'].map((h) => (
                        <th key={h} className="pb-2 text-center font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {season.map((s) => {
                      const player = playerOf(s.playerId)!;
                      return (
                        <tr key={s.playerId} className="border-t">
                          <td className="py-2.5">
                            <Link href={`/players/${player.id}`} className="font-semibold hover:text-primary hover:underline">
                              #{player.number} {player.name}
                            </Link>
                          </td>
                          {[
                            s.games,
                            `${s.wins}-${s.losses}`,
                            formatInnings(s.outs),
                            s.hits,
                            s.runs,
                            s.earnedRuns,
                            s.walks,
                            s.strikeouts,
                            s.homeRuns,
                            formatRate(era(s)),
                            formatRate(whip(s)),
                            formatRate(strikeoutsPerGame(s)),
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
                  J = juegos lanzados · G-P = ganados y perdidos · IP = entradas lanzadas · C = carreras · CL = carreras
                  limpias · ERA = carreras limpias por 9 entradas · WHIP = bases por bolas + hits por entrada · K/9 = ponches
                  por 9 entradas. Los líderes de ERA y WHIP necesitan 3+ entradas.
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
