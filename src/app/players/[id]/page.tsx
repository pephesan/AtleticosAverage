// src/app/players/[id]/page.tsx
import { getGames, getPitchingEvents, getPlayerById, getPlayerStatsById } from '@/lib/supabase-queries';
import { era, formatInnings, formatRate, seasonPitching, whip, type PitchingEvent } from '@/lib/pitching';
import type { GameDB } from '@/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { secondaryPositions } from '@/lib/positions';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Edit, TrendingUp, Target, Zap, Award } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PlayerStatsChart } from '@/components/PlayerStatsChart';
import { IconBadge } from '@/components/IconBadge';
import { BaseballIcon, BatIcon } from '@/components/icons/baseball';

export const dynamic = 'force-dynamic';

export default async function PlayerDetailPage({ 
  params 
}: { 
  params: Promise<{ id: string }> 
}) {
  const { id } = await params;
  
  // Rutas para agregar jugadores -> página pública de gestión
  if (id === 'new' || id === 'create' || id === 'add') {
    redirect('/players/manage');
  }
  
  const playerId = parseInt(id);
  
  const player = await getPlayerById(playerId);
  const stats = await getPlayerStatsById(playerId);
  const [pitchingEvents, games] = await Promise.all([
    getPitchingEvents() as Promise<PitchingEvent[]>,
    getGames() as Promise<GameDB[]>,
  ]);
  const pitching = seasonPitching(pitchingEvents, games).find((s) => s.playerId === playerId);

  if (!player) {
    notFound();
  }

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8 space-y-8">
        
        {/* Back Button */}
        <Button variant="ghost" asChild className="gap-2">
          <Link href="/players">
            <ArrowLeft className="w-4 h-4" />
            Volver a Jugadores
          </Link>
        </Button>

        {/* Player Header Card */}
        <div className="relative overflow-hidden rounded-3xl field-texture border-4 border-leatherbluetext-field-foreground shadow-2xl">
          <div className="absolute inset-0 bg-grid-white/[0.05] bg-[size:20px_20px]" />
          
          <div className="relative z-10">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="flex items-center gap-6">
                {/* Player Number */}
                <div className="w-28 h-28 rounded-3xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-2xl">
                  <span className="text-6xl font-black">{player.number}</span>
                </div>

                {/* Player Info */}
                <div>
                  <h1 className="text-4xl md:text-5xl font-black mb-2">{player.name}</h1>
                  <div className="flex items-center gap-3">
                    <Badge className="bg-white/20 backdrop-blur-sm border-0 text-white text-lg px-4 py-1">
                      {player.position}
                    </Badge>
                    {secondaryPositions(player).length > 0 && (
                      <span className="text-sm opacity-80">También juega {secondaryPositions(player).join(', ')}</span>
                    )}
                    {stats && stats.batting_average > 0.300 && (
                      <Badge className="bg-gold text-gold-foreground border-0 text-lg px-4 py-1">
                        ⭐ All-Star
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pitcheo, si ha lanzado */}
        {pitching && (
          <Card className="border-0 shadow-xl bg-card">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-2xl">Pitcheo</CardTitle>
                  <CardDescription>Temporada como pitcher</CardDescription>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href="/stats/pitchers">Ver todos los pitchers</Link>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-3 text-center sm:grid-cols-6">
                {[
                  ['G-P', `${pitching.wins}-${pitching.losses}`],
                  ['ERA', formatRate(era(pitching))],
                  ['IP', formatInnings(pitching.outs)],
                  ['K', pitching.strikeouts],
                  ['BB', pitching.walks],
                  ['WHIP', formatRate(whip(pitching))],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg bg-muted p-3">
                    <p className="font-scoreboard text-2xl">{value}</p>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {stats ? (
          <>
            {/* Main Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              
              {/* Batting Average */}
              <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-2">
                    <Target className="w-8 h-8 opacity-80" />
                  </div>
                  <p className="text-5xl font-black mb-1">
                    .{(stats.batting_average * 1000).toFixed(0)}
                  </p>
                  <p className="text-scoreboard-muted font-medium">Promedio de Bateo</p>
                </CardContent>
              </Card>

              {/* Home Runs */}
              <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-2">
                    <Zap className="w-8 h-8 opacity-80" />
                  </div>
                  <p className="text-5xl font-black mb-1">{stats.home_runs}</p>
                  <p className="text-scoreboard-muted font-medium">Home Runs</p>
                </CardContent>
              </Card>

              {/* RBIs */}
              <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-2">
                    <TrendingUp className="w-8 h-8 opacity-80" />
                  </div>
                  <p className="text-5xl font-black mb-1">{stats.rbi}</p>
                  <p className="text-scoreboard-muted font-medium">Carreras Impulsadas</p>
                </CardContent>
              </Card>

              {/* Hits */}
              <Card className="border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-2">
                    <Award className="w-8 h-8 opacity-80" />
                  </div>
                  <p className="text-5xl font-black mb-1">{stats.hits}</p>
                  <p className="text-scoreboard-muted font-medium">Hits Totales</p>
                </CardContent>
              </Card>
            </div>

            {/* Detailed Stats */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Offensive Stats */}
              <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <IconBadge tone="leather" size="sm">
                      <BatIcon />
                    </IconBadge>
                    <div>
                      <CardTitle>Estadísticas Ofensivas</CardTitle>
                      <CardDescription>Rendimiento al bat</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <StatItem label="Juegos" value={stats.games_played} />
                    <StatItem label="Turnos al Bat" value={stats.at_bats} />
                    <StatItem label="Hits" value={stats.hits} />
                    <StatItem label="Dobles" value={stats.doubles} />
                    <StatItem label="Triples" value={stats.triples} />
                    <StatItem label="Home Runs" value={stats.home_runs} />
                    <StatItem label="RBI" value={stats.rbi} />
                    <StatItem label="Bases Robadas" value={stats.stolen_bases} />
                  </div>
                </CardContent>
              </Card>

              {/* Advanced Stats */}
              <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <IconBadge tone="clay" size="sm">
                      <BaseballIcon />
                    </IconBadge>
                    <div>
                      <CardTitle>Estadísticas Avanzadas</CardTitle>
                      <CardDescription>Análisis detallado</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <StatItem 
                      label="Promedio" 
                      value={`.${(stats.batting_average * 1000).toFixed(0)}`}
                      highlight
                    />
                    <StatItem 
                      label="OBP" 
                      value={`.${((stats.obp || 0) * 1000).toFixed(0)}`}
                      highlight
                    />
                    <StatItem 
                      label="SLG" 
                      value={`.${((stats.slg || 0) * 1000).toFixed(0)}`}
                      highlight
                    />
                    <StatItem 
                      label="OPS" 
                      value={`.${(((stats.obp || 0) + (stats.slg || 0)) * 1000).toFixed(0)}`}
                      highlight
                    />
                    <StatItem label="Walks" value={stats.walks} />
                    <StatItem label="Strikeouts" value={stats.strikeouts} />
                  </div>

                  {/* Performance Bars */}
                  <div className="pt-4 space-y-3">
                    <PerformanceBar 
                      label="Promedio de Bateo" 
                      value={stats.batting_average || 0} 
                      max={0.400}
                      color="blue"
                    />
                    <PerformanceBar 
                      label="On Base %" 
                      value={stats.obp || 0} 
                      max={0.500}
                      color="green"
                    />
                    <PerformanceBar 
                      label="Slugging %" 
                      value={stats.slg || 0} 
                      max={0.700}
                      color="purple"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Chart */}
            <PlayerStatsChart stats={stats} />

          </>
        ) : (
          <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
            <CardContent className="py-16 text-center">
              <Award className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-bold mb-2">Sin Estadísticas</h3>
              <p className="text-muted-foreground mb-6">
                Este jugador aún no tiene estadísticas registradas
              </p>
              <Button asChild size="lg" className="font-display uppercase tracking-wider">
                <Link href={`/stats/add?player=${playerId}`}>
                  + Agregar Estadísticas
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  );
}

// Helper Components
function StatItem({ 
  label, 
  value, 
  highlight = false 
}: { 
  label: string; 
  value: number | string; 
  highlight?: boolean;
}) {
  return (
    <div className="p-4 rounded-xl bg-muted hover:bg-muted transition-colors">
      <p className={`text-2xl font-black ${highlight ? 'text-primary ' : 'text-foreground '}`}>
        {value}
      </p>
      <p className="text-xs text-muted-foreground font-medium mt-1">{label}</p>
    </div>
  );
}

function PerformanceBar({ 
  label, 
  value, 
  max, 
  color 
}: { 
  label: string; 
  value: number; 
  max: number; 
  color: 'blue' | 'green' | 'purple';
}) {
  const percentage = Math.min((value / max) * 100, 100);
  const colorClasses = {
    blue: 'bg-primary',
    green: 'bg-win',
    purple: 'bg-leather',
  };

  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-2">
        <span className="font-medium">{label}</span>
        <span className="font-bold">.{(value * 1000).toFixed(0)}</span>
      </div>
      <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
        <div 
          className={`h-3 rounded-full transition-all duration-500 ${colorClasses[color]}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}