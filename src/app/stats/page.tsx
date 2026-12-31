// src/app/stats/page.tsx
import { getPlayers, getPlayerStats, getTeamStats } from '@/lib/supabase-queries';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Link from 'next/link';
import { Trophy, Target, Zap, Award, Crown, Plus } from 'lucide-react';
import { TeamStatsChart } from '@/components/TeamStatsChart';
import { IconBadge } from '@/components/IconBadge';
import { BaseballIcon, BatIcon } from '@/components/icons/baseball';
import { qualifyingAtBats } from '@/lib/batting';

export const dynamic = 'force-dynamic';

export default async function StatsPage() {
  const players = await getPlayers();
  const playerStats = await getPlayerStats();
  const teamStats = await getTeamStats();

  if (!teamStats) {
    return <div>Error cargando datos</div>;
  }

  // Rankings. El de promedio pide un mínimo de turnos para que un 1 de 1 no quede primero.
  const minAtBats = qualifyingAtBats(teamStats.games_played);
  const qualifiedStats = playerStats.filter((s) => s.at_bats >= minAtBats);
  const topBatters = [...qualifiedStats]
    .sort((a, b) => b.batting_average - a.batting_average)
    .slice(0, 10)
    .map((stat, index) => ({
      ...stat,
      player: players.find(p => p.id === stat.player_id),
      rank: index + 1
    }));

  const topHomeRuns = [...playerStats]
    .filter((s) => s.home_runs > 0)
    .sort((a, b) => b.home_runs - a.home_runs)
    .slice(0, 10)
    .map((stat, index) => ({
      ...stat,
      player: players.find(p => p.id === stat.player_id),
      rank: index + 1
    }));

  const topRBI = [...playerStats]
    .filter((s) => s.rbi > 0)
    .sort((a, b) => b.rbi - a.rbi)
    .slice(0, 10)
    .map((stat, index) => ({
      ...stat,
      player: players.find(p => p.id === stat.player_id),
      rank: index + 1
    }));

  const topStolenBases = [...playerStats]
    .filter((s) => s.stolen_bases > 0)
    .sort((a, b) => b.stolen_bases - a.stolen_bases)
    .slice(0, 10)
    .map((stat, index) => ({
      ...stat,
      player: players.find(p => p.id === stat.player_id),
      rank: index + 1
    }));

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8 space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconBadge tone="clay" size="md">
              <BatIcon />
            </IconBadge>
            <div>
              <h1 className="text-3xl font-black text-foreground dark:text-white">
                Estadísticas
              </h1>
              <p className="text-muted-foreground">Análisis completo de rendimiento</p>
            </div>
          </div>
          <Button asChild className="gap-2 font-display uppercase tracking-wider">
            <Link href="/stats/pitchers">
              <BaseballIcon />
              Pitcheo
            </Link>
          </Button>
        </div>

        {/* Team Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          
          <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <Target className="w-8 h-8 opacity-80" />
              </div>
              <p className="text-5xl font-black mb-1">
                .{(teamStats.team_batting_average * 1000).toFixed(0)}
              </p>
              <p className="text-scoreboard-muted font-medium">Promedio del Equipo</p>
            </CardContent>
          </Card>

          <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <Zap className="w-8 h-8 opacity-80" />
              </div>
              <p className="text-5xl font-black mb-1">{teamStats.total_runs}</p>
              <p className="text-scoreboard-muted font-medium">Carreras Totales</p>
            </CardContent>
          </Card>

          <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <Trophy className="w-8 h-8 opacity-80" />
              </div>
              <p className="text-5xl font-black mb-1">{teamStats.total_hits}</p>
              <p className="text-scoreboard-muted font-medium">Hits Totales</p>
            </CardContent>
          </Card>

          <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <Award className="w-8 h-8 opacity-80" />
              </div>
              <p className="text-5xl font-black mb-1">{players.length}</p>
              <p className="text-scoreboard-muted font-medium">Jugadores Activos</p>
            </CardContent>
          </Card>
        </div>

        {/* Charts */}
        <TeamStatsChart playerStats={qualifiedStats} players={players} />

        {/* Rankings Tabs */}
        <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
          <CardHeader>
            <div className="flex items-center gap-3">
              <IconBadge tone="gold" size="sm">
                <Crown />
              </IconBadge>
              <div>
                <CardTitle className="text-2xl">Rankings de Líderes</CardTitle>
                <CardDescription>
                  Top 10 por categoría. Para promedio se necesitan {minAtBats}+ turnos al bat (2 por juego del equipo).
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="avg" className="w-full">
              <TabsList className="grid w-full grid-cols-4 h-12 bg-muted">
                <TabsTrigger value="avg" className="data-[state=active]:bg-primary data-[state=active]:text-white">
                  Promedio
                </TabsTrigger>
                <TabsTrigger value="hr" className="data-[state=active]:bg-clay data-[state=active]:text-white">
                  Home Runs
                </TabsTrigger>
                <TabsTrigger value="rbi" className="data-[state=active]:bg-win data-[state=active]:text-white">
                  RBI
                </TabsTrigger>
                <TabsTrigger value="sb" className="data-[state=active]:bg-leather data-[state=active]:text-white">
                  Bases Robadas
                </TabsTrigger>
              </TabsList>

              {/* Promedio */}
              <TabsContent value="avg" className="mt-6">
                <div className="space-y-3">
                  {topBatters.map((stat) => (
                    <Link 
                      key={stat.player_id} 
                      href={`/players/${stat.player_id}`}
                      className="block group"
                    >
                      <div className="flex items-center gap-4 p-4 rounded-xl hover:bg-primary/10 transition-colors border-2 border-transparent hover:border-primary">
                        
                        {/* Rank */}
                        <div className={`
                          w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg shrink-0
                          ${stat.rank === 1 ? 'bg-gold text-gold-foreground' : ''}
                          ${stat.rank === 2 ? 'bg-leather text-leather-foreground' : ''}
                          ${stat.rank === 3 ? 'bg-clay text-clay-foreground' : ''}
                          ${stat.rank > 3 ? 'bg-muted text-foreground' : ''}
                        `}>
                          {stat.rank}
                        </div>

                        {/* Player */}
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-leather text-leather-foreground flex items-center justify-center font-bold shrink-0">
                            {stat.player?.number}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-base truncate group-hover:text-primary transition-colors">
                              {stat.player?.name}
                            </p>
                            <p className="text-sm text-muted-foreground">{stat.player?.position}</p>
                          </div>
                        </div>

                        {/* Stat */}
                        <div className="text-right shrink-0">
                          <p className="text-3xl font-black text-primary">
                            .{(stat.batting_average * 1000).toFixed(0)}
                          </p>
                          <p className="text-xs text-muted-foreground">{stat.at_bats} AB</p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </TabsContent>

              {/* Home Runs */}
              <TabsContent value="hr" className="mt-6">
                <div className="space-y-3">
                  {topHomeRuns.map((stat) => (
                    <Link 
                      key={stat.player_id} 
                      href={`/players/${stat.player_id}`}
                      className="block group"
                    >
                      <div className="flex items-center gap-4 p-4 rounded-xl hover:bg-clay/10 transition-colors border-2 border-transparent hover:border-clay">
                        
                        <div className={`
                          w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg shrink-0
                          ${stat.rank === 1 ? 'bg-gold text-gold-foreground' : ''}
                          ${stat.rank === 2 ? 'bg-leather text-leather-foreground' : ''}
                          ${stat.rank === 3 ? 'bg-clay text-clay-foreground' : ''}
                          ${stat.rank > 3 ? 'bg-muted text-foreground' : ''}
                        `}>
                          {stat.rank}
                        </div>

                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-leather text-leather-foreground flex items-center justify-center font-bold shrink-0">
                            {stat.player?.number}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-base truncate group-hover:text-clay transition-colors">
                              {stat.player?.name}
                            </p>
                            <p className="text-sm text-muted-foreground">{stat.player?.position}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-3xl font-black text-clay">
                            {stat.home_runs}
                          </p>
                          <p className="text-xs text-muted-foreground">HR</p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </TabsContent>

              {/* RBI */}
              <TabsContent value="rbi" className="mt-6">
                <div className="space-y-3">
                  {topRBI.map((stat) => (
                    <Link 
                      key={stat.player_id} 
                      href={`/players/${stat.player_id}`}
                      className="block group"
                    >
                      <div className="flex items-center gap-4 p-4 rounded-xl hover:bg-win/10 transition-colors border-2 border-transparent hover:border-win">
                        
                        <div className={`
                          w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg shrink-0
                          ${stat.rank === 1 ? 'bg-gold text-gold-foreground' : ''}
                          ${stat.rank === 2 ? 'bg-leather text-leather-foreground' : ''}
                          ${stat.rank === 3 ? 'bg-clay text-clay-foreground' : ''}
                          ${stat.rank > 3 ? 'bg-muted text-foreground' : ''}
                        `}>
                          {stat.rank}
                        </div>

                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-leather text-leather-foreground flex items-center justify-center font-bold shrink-0">
                            {stat.player?.number}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-base truncate group-hover:text-win transition-colors">
                              {stat.player?.name}
                            </p>
                            <p className="text-sm text-muted-foreground">{stat.player?.position}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-3xl font-black text-win">
                            {stat.rbi}
                          </p>
                          <p className="text-xs text-muted-foreground">RBI</p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </TabsContent>

              {/* Stolen Bases */}
              <TabsContent value="sb" className="mt-6">
                <div className="space-y-3">
                  {topStolenBases.map((stat) => (
                    <Link 
                      key={stat.player_id} 
                      href={`/players/${stat.player_id}`}
                      className="block group"
                    >
                      <div className="flex items-center gap-4 p-4 rounded-xl hover:bg-leather/10 transition-colors border-2 border-transparent hover:border-leather">
                        
                        <div className={`
                          w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg shrink-0
                          ${stat.rank === 1 ? 'bg-gold text-gold-foreground' : ''}
                          ${stat.rank === 2 ? 'bg-leather text-leather-foreground' : ''}
                          ${stat.rank === 3 ? 'bg-clay text-clay-foreground' : ''}
                          ${stat.rank > 3 ? 'bg-muted text-foreground' : ''}
                        `}>
                          {stat.rank}
                        </div>

                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-leather text-leather-foreground flex items-center justify-center font-bold shrink-0">
                            {stat.player?.number}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-base truncate group-hover:text-leather transition-colors">
                              {stat.player?.name}
                            </p>
                            <p className="text-sm text-muted-foreground">{stat.player?.position}</p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-3xl font-black text-leather">
                            {stat.stolen_bases}
                          </p>
                          <p className="text-xs text-muted-foreground">SB</p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}