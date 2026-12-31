// src/app/page.tsx
import { qualifyingAtBats } from '@/lib/batting';
import { loadSeasonData } from '@/lib/season-data';
import { battingByPlayer, teamSummary } from '@/lib/team-stats';
import { Mascot } from '@/components/Mascot';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ArrowRight, DollarSign, Star } from 'lucide-react';
import { BaseballIcon, BatIcon, DiamondIcon, HelmetIcon } from '@/components/icons/baseball';
import { TEAM } from '@/lib/team';
import { cn } from '@/lib/utils';

export const dynamic = 'force-dynamic';

// Promedio estilo béisbol: .312 / 1.000
const formatAvg = (avg: number) => avg.toFixed(3).replace(/^0/, '');

const formatGameDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });

function SectionHeader({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-leather text-leather-foreground ring-4 ring-chalk shadow">
          {icon}
        </div>
        <div>
          <h2 className="text-2xl md:text-3xl font-bold uppercase leading-none">{title}</h2>
          <p className="text-sm text-muted-foreground mt-1">{description}</p>
          <div className="stitch-divider w-28 mt-2" aria-hidden="true" />
        </div>
      </div>
      {action}
    </div>
  );
}

export default async function Home() {
  // Temporada más reciente, calculada desde las jugadas del scorecard
  const data = await loadSeasonData();
  const players = data.players;
  const games = data.games;
  const team = teamSummary(data.games, data.atBats, data.pitching);
  const playerStats = battingByPlayer(
    players.map((p) => p.id),
    data.atBats
  ).filter((s) => s.at_bats + s.walks > 0);
  const teamStats = {
    wins: team.record.wins,
    losses: team.record.losses,
    games_played: team.gamesPlayed,
    team_batting_average: team.batting.batting_average,
  };

  // Juegos ya jugados, del más reciente al más antiguo
  const playedGames = games.filter((game) => game.result !== null);
  const lastGames = playedGames.slice(0, 5);

  // Racha: resultados iguales consecutivos desde el último juego
  const streakType = playedGames[0]?.result ?? null;
  let streakCount = 0;
  for (const game of playedGames) {
    if (game.result !== streakType) break;
    streakCount++;
  }
  const streakLabel = streakType ? `${streakCount}${streakType === 'T' ? 'E' : streakType}` : '—';

  // Año de la temporada: el del juego más reciente, o el actual si no hay juegos
  const seasonYear = data.season;

  // Top 3 bateadores, con un mínimo de turnos para que un 1 de 1 no quede primero
  const minAtBats = qualifyingAtBats(teamStats.games_played);
  const topBatters = [...playerStats]
    .filter((stat) => stat.at_bats >= minAtBats)
    .sort((a, b) => b.batting_average - a.batting_average)
    .slice(0, 3)
    .map((stat) => ({ ...stat, player: players.find((p) => p.id === stat.player_id) }));

  const gamesDecided = teamStats.wins + teamStats.losses;
  const winPercentage = gamesDecided > 0 ? teamStats.wins / gamesDecided : 0;

  const scoreboardCells = [
    { label: 'Récord', value: `${teamStats.wins}-${teamStats.losses}`, note: `${formatAvg(winPercentage)} PCT` },
    { label: 'AVG', value: formatAvg(teamStats.team_batting_average), note: 'Equipo' },
    { label: 'Racha', value: streakLabel, note: 'Actual' },
    { label: 'Roster', value: String(players.length), note: 'Jugadores' },
  ];

  const quickActions = [
    { href: '/players', title: 'Jugadores', description: 'Ver roster completo', icon: HelmetIcon, tone: 'bg-leather text-leather-foreground' },
    { href: '/games', title: 'Juegos', description: 'Calendario y resultados', icon: DiamondIcon, tone: 'bg-field text-field-foreground' },
    { href: '/stats', title: 'Estadísticas', description: 'Análisis detallado', icon: BatIcon, tone: 'bg-gold text-gold-foreground' },
    { href: '/finanzas', title: 'Finanzas', description: 'Control de pagos', icon: DollarSign, tone: 'bg-clay text-clay-foreground' },
  ];

  const cardTilt = ['-rotate-1', 'rotate-1', '-rotate-1'];

  return (
    <div className="container mx-auto px-4 py-8 space-y-12">

      {/* Pizarra del estadio */}
      <section className="scoreboard-panel rounded-xl border-4 border-leather shadow-xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b-2 border-scoreboard-line">
          <div className="flex items-center gap-3">
            <Mascot pose="bateando" priority className="-my-2 h-20 w-auto md:h-24" />
            <h1 className="font-script text-5xl md:text-6xl text-chalk -rotate-2 drop-shadow-[0_3px_0_var(--stitch)]">
              {TEAM.shortName}
            </h1>
            <span className="hidden font-display text-sm uppercase tracking-[0.35em] text-scoreboard-muted sm:inline">
              {TEAM.city.split(',')[0]}
            </span>
          </div>
          <span className="font-display text-sm uppercase tracking-[0.3em] text-scoreboard-muted">
            Temporada {seasonYear}
          </span>
        </div>

        <div className="grid lg:grid-cols-[1fr_1.1fr]">
          {/* Números grandes */}
          <div className="grid grid-cols-2 divide-x divide-y divide-scoreboard-line border-b-2 lg:border-b-0 lg:border-r-2 border-scoreboard-line">
            {scoreboardCells.map((cell) => (
              <div key={cell.label} className="px-6 py-5">
                <p className="font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">{cell.label}</p>
                <p className="font-scoreboard scoreboard-glow text-5xl md:text-6xl mt-1">{cell.value}</p>
                <p className="text-xs uppercase tracking-widest text-scoreboard-muted mt-1">{cell.note}</p>
              </div>
            ))}
          </div>

          {/* Últimos juegos, estilo marcador */}
          <div className="px-6 py-5">
            <p className="font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted mb-3">Últimos juegos</p>
            {lastGames.length === 0 ? (
              <p className="text-scoreboard-muted">Aún no hay juegos jugados.</p>
            ) : (
              <table className="w-full font-scoreboard text-lg">
                <thead>
                  <tr className="text-xs text-scoreboard-muted uppercase tracking-widest">
                    <th className="text-left font-normal pb-2">Fecha</th>
                    <th className="text-left font-normal pb-2">Rival</th>
                    <th className="w-12 text-center font-normal pb-2">Nos</th>
                    <th className="w-12 text-center font-normal pb-2">Riv</th>
                    <th className="w-10 pb-2" />
                  </tr>
                </thead>
                <tbody>
                  {lastGames.map((game) => (
                    <tr key={game.id} className="border-t border-scoreboard-line">
                      <td className="py-2 text-scoreboard-muted text-sm whitespace-nowrap">{formatGameDate(game.date)}</td>
                      <td className="py-2 pr-2 truncate max-w-[10rem] text-chalk">
                        {game.location === 'away' ? '@ ' : ''}{game.opponent}
                      </td>
                      <td className="py-2 text-center scoreboard-glow">{game.score_us}</td>
                      <td className="py-2 text-center scoreboard-glow">{game.score_them}</td>
                      <td className="py-2 text-right">
                        <span
                          className={cn(
                            'inline-flex h-7 w-7 items-center justify-center rounded-sm text-sm font-bold',
                            game.result === 'W' && 'bg-win text-win-foreground',
                            game.result === 'L' && 'bg-loss text-loss-foreground',
                            game.result === 'T' && 'bg-neutral-state text-neutral-state-foreground'
                          )}
                        >
                          {game.result === 'T' ? 'E' : game.result}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>

      {/* Top bateadores: tarjetas coleccionables */}
      <section>
        <SectionHeader
          icon={<Star className="w-6 h-6" />}
          title="Top Bateadores"
          description={`Los mejores 3 promedios de la temporada (${minAtBats}+ turnos al bat)`}
          action={
            <Button asChild variant="ghost" className="gap-2 font-display uppercase tracking-wider">
              <Link href="/players">
                Ver todos
                <ArrowRight className="w-4 h-4" />
              </Link>
            </Button>
          }
        />
        {topBatters.length === 0 && (
          <p className="rounded-lg border-2 border-dashed p-8 text-center text-muted-foreground">
            Todavía nadie tiene los {minAtBats} turnos al bat necesarios para el ranking.
          </p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 px-2">
          {topBatters.map((batter, index) => (
            <Link
              key={batter.player_id}
              href={`/players/${batter.player_id}`}
              className={cn(
                'group block rounded-xl bg-chalk p-2.5 shadow-lg ring-1 ring-black/10 transition-transform duration-300 hover:rotate-0 hover:-translate-y-1',
                cardTilt[index]
              )}
            >
              <div className="overflow-hidden rounded-lg border-2 border-leather bg-card">
                <div className="field-texture relative flex h-40 items-center justify-center">
                  <span className="font-display text-8xl font-bold text-field-foreground/90 drop-shadow-[0_4px_0_rgb(0_0_0/0.25)]">
                    {batter.player?.number}
                  </span>
                  {/* Lugar en forma de base */}
                  <span className="absolute left-3 top-3 flex h-9 w-9 rotate-45 items-center justify-center bg-gold shadow">
                    <span className="-rotate-45 font-display text-lg font-bold text-gold-foreground">{index + 1}</span>
                  </span>
                  <BaseballIcon className="absolute bottom-2 right-2 h-8 w-8 text-field-foreground/40 transition-transform duration-500 group-hover:rotate-180" />
                </div>
                <div className="bg-leather px-3 py-2 text-leather-foreground">
                  <p className="font-script text-3xl leading-tight truncate">{batter.player?.name}</p>
                  <p className="font-display text-[11px] uppercase tracking-[0.3em] text-gold">{batter.player?.position}</p>
                </div>
                <div className="grid grid-cols-3 divide-x divide-border py-2 text-center">
                  {[
                    { label: 'AVG', value: formatAvg(batter.batting_average) },
                    { label: 'HR', value: batter.home_runs },
                    { label: 'RBI', value: batter.rbi },
                  ].map((stat) => (
                    <div key={stat.label}>
                      <p className="font-scoreboard text-2xl">{stat.value}</p>
                      <p className="font-display text-[11px] uppercase tracking-widest text-muted-foreground">{stat.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Roster completo */}
      <section>
        <SectionHeader
          icon={<HelmetIcon className="w-6 h-6" />}
          title="Roster"
          description={`${players.length} jugadores en el equipo`}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {players.map((player) => {
            const stats = playerStats.find((s) => s.player_id === player.id);
            return (
              <Link key={player.id} href={`/players/${player.id}`} className="group">
                <Card className="h-full border-2 transition-all hover:border-primary hover:shadow-lg">
                  <CardContent className="pt-5">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="home-plate flex h-16 w-14 shrink-0 items-start justify-center bg-leather pt-2 font-scoreboard text-2xl text-leather-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        {player.number}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate font-bold text-base transition-colors group-hover:text-primary">
                          {player.name}
                        </h3>
                        <p className="font-display text-xs uppercase tracking-widest text-muted-foreground">{player.position}</p>
                      </div>
                    </div>

                    {stats ? (
                      <div className="grid grid-cols-3 gap-2 border-t border-dashed pt-3 text-center">
                        {[
                          { label: 'AVG', value: formatAvg(stats.batting_average) },
                          { label: 'HR', value: stats.home_runs },
                          { label: 'RBI', value: stats.rbi },
                        ].map((stat) => (
                          <div key={stat.label}>
                            <p className="font-scoreboard text-lg text-primary">{stat.value}</p>
                            <p className="font-display text-[11px] uppercase tracking-widest text-muted-foreground">{stat.label}</p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="border-t border-dashed pt-3 text-center">
                        <p className="text-sm text-muted-foreground">Sin estadísticas</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Accesos rápidos */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link key={action.href} href={action.href} className="group">
              <Card className="h-full border-2 transition-all hover:border-primary hover:shadow-lg">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className={cn('rounded-full p-4 ring-4 ring-chalk transition-transform group-hover:scale-110', action.tone)}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold uppercase tracking-wide">{action.title}</h3>
                      <p className="text-sm text-muted-foreground">{action.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
