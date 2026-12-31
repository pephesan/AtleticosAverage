// src/app/players/page.tsx
import { loadSeasonData } from '@/lib/season-data';
import { battingByPlayer, formatAverage, teamSummary } from '@/lib/team-stats';
import { qualifyingAtBats } from '@/lib/batting';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { secondaryPositions } from '@/lib/positions';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Users, Search, Trophy } from 'lucide-react';
import { PlayersSearch } from '@/components/PlayersSearch';
import { IconBadge } from '@/components/IconBadge';
import { BaseballIcon, BatIcon, HelmetIcon } from '@/components/icons/baseball';

export const dynamic = 'force-dynamic';

export default async function PlayersPage() {
  // Temporada más reciente, calculada desde las jugadas del scorecard
  const data = await loadSeasonData();
  const players = data.players;
  const playerStats = battingByPlayer(
    players.map((p) => p.id),
    data.atBats
  ).filter((s) => s.at_bats + s.walks > 0);
  const team = teamSummary(data.games, data.atBats, data.pitching);

  // Stats del equipo: promedio = hits totales / turnos totales
  const totalPlayers = players.length;
  const avgBattingAvg = team.batting.batting_average;
  const totalHomeRuns = team.batting.home_runs;
  const minAtBats = qualifyingAtBats(team.gamesPlayed);
  const topBatter = [...playerStats]
    .filter((s) => s.at_bats >= minAtBats)
    .sort((a, b) => b.batting_average - a.batting_average)[0];
  const topBatterPlayer = players.find(p => p.id === topBatter?.player_id);

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8 space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconBadge tone="leather" size="md">
              <HelmetIcon />
            </IconBadge>
            <div>
              <h1 className="text-3xl font-black text-foreground dark:text-white">
                Jugadores
              </h1>
              <p className="text-muted-foreground">Roster completo del equipo</p>
            </div>
          </div>
          <Button asChild size="lg" className="gap-2 font-display uppercase tracking-wider">
            <Link href="/players/manage">
              + Agregar o editar jugadores
            </Link>
          </Button>
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-0 shadow-lg bg-card border-2">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <IconBadge tone="primary" size="sm">
                  <HelmetIcon />
                </IconBadge>
                <div>
                  <p className="text-3xl font-black text-primary">
                    {totalPlayers}
                  </p>
                  <p className="text-sm text-muted-foreground">Total Jugadores</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-card border-2">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <IconBadge tone="win" size="sm">
                  <BatIcon />
                </IconBadge>
                <div>
                  <p className="text-3xl font-black text-win">
                    .{(avgBattingAvg * 1000).toFixed(0)}
                  </p>
                  <p className="text-sm text-muted-foreground">Promedio Equipo</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-card border-2">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <IconBadge tone="clay" size="sm">
                  <BaseballIcon />
                </IconBadge>
                <div>
                  <p className="text-3xl font-black text-clay">
                    {totalHomeRuns}
                  </p>
                  <p className="text-sm text-muted-foreground">Home Runs Total</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg bg-card border-2">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <IconBadge tone="gold" size="sm">
                  <Trophy />
                </IconBadge>
                <div>
                  <p className="text-xl font-black text-clay dark:text-gold truncate">
                    {topBatterPlayer?.name || 'N/A'}
                  </p>
                  <p className="text-sm text-muted-foreground">Mejor Bateador</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search Bar */}
        <PlayersSearch />

        {/* Players Grid */}
        <div className="stagger grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {players.map((player) => {
            const stats = playerStats.find((s) => s.player_id === player.id);
            const isTopBatter = topBatter?.player_id === player.id;
            
            return (
              <Link 
                key={player.id}
                href={`/players/${player.id}`}
                className="group"
              >
                <div className="relative">
                  {/* Glow effect */}
                  
                  <Card className="relative border-2 hover:border-primary transition-all hover:shadow-2xl h-full overflow-hidden">
                    {/* Top Badge */}
                    {isTopBatter && (
                      <div className="absolute top-3 right-3 z-10">
                        <Badge className="bg-gold text-gold-foreground border-0 shadow-lg">
                          👑 Top
                        </Badge>
                      </div>
                    )}

                    <CardContent className="pt-6">
                      {/* Player Header */}
                      <div className="flex items-start gap-4 mb-4">
                        <div className="w-20 h-20 rounded-2xl flex items-center justify-center font-black text-3xl text-leather-foreground bg-leather group-hover:scale-110 transition-transform shadow-xl">
                          {player.number}
                        </div>
                        <div className="flex-1 min-w-0 pt-2">
                          <h3 className="font-black text-xl mb-1 group-hover:text-primary transition-colors truncate">
                            {player.name}
                          </h3>
                          <Badge variant="secondary" className="font-semibold">
                            {player.position}
                          </Badge>
                          {secondaryPositions(player).length > 0 && (
                            <span className="ml-2 text-xs text-muted-foreground">{secondaryPositions(player).join(', ')}</span>
                          )}
                        </div>
                      </div>

                      {/* Stats */}
                      {stats ? (
                        <div className="space-y-3 pt-4 border-t">
                          <div className="grid grid-cols-3 gap-3 text-center">
                            <div>
                              <p className="text-2xl font-black text-primary">
                                {formatAverage(stats.batting_average)}
                              </p>
                              <p className="text-xs text-muted-foreground font-medium">AVG</p>
                            </div>
                            <div>
                              <p className="text-2xl font-black text-primary">
                                {stats.home_runs}
                              </p>
                              <p className="text-xs text-muted-foreground font-medium">HR</p>
                            </div>
                            <div>
                              <p className="text-2xl font-black text-primary">
                                {stats.rbi}
                              </p>
                              <p className="text-xs text-muted-foreground font-medium">RBI</p>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3 text-center">
                            <div>
                              <p className="text-lg font-bold text-primary">
                                {stats.hits}
                              </p>
                              <p className="text-xs text-muted-foreground">H</p>
                            </div>
                            <div>
                              <p className="text-lg font-bold text-primary">
                                {stats.walks}
                              </p>
                              <p className="text-xs text-muted-foreground">BB</p>
                            </div>
                            <div>
                              <p className="text-lg font-bold text-primary">
                                {stats.stolen_bases}
                              </p>
                              <p className="text-xs text-muted-foreground">SB</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-6 border-t">
                          <p className="text-sm text-muted-foreground">Sin estadísticas disponibles</p>
                        </div>
                      )}

                      {/* View Details Button */}
                      <div className="mt-4 pt-4 border-t">
                        <Button 
                          variant="ghost" 
                          className="w-full group-hover:bg-primary group-hover:text-white transition-colors"
                        >
                          Ver Detalles →
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Empty State */}
        {players.length === 0 && (
          <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
            <CardContent className="py-16 text-center">
              <Users className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-bold mb-2">No hay jugadores</h3>
              <p className="text-muted-foreground mb-6">
                Comienza agregando jugadores al roster
              </p>
              <Button asChild size="lg" className="font-display uppercase tracking-wider">
                <Link href="/players/new">
                  + Agregar Primer Jugador
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  );
}