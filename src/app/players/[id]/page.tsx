// src/app/players/[id]/page.tsx
import { gameMvp } from '@/lib/awards';
import { getPlayerById } from '@/lib/supabase-queries';
import { era, formatInnings, formatRate, seasonPitching, whip } from '@/lib/pitching';
import { computeBattingStats } from '@/lib/batting';
import { loadSeasonData } from '@/lib/season-data';
import { formatAverage, hitStreak, lastGames, ops, playerAttendance, playerGameLog } from '@/lib/team-stats';
import { SeasonSelect } from '@/components/SeasonSelect';
import { PlayerTrendChart } from '@/components/TrendCharts';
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

/** Errores por posición: "2 en SS, 1 en 2B" */
function errorsByPlayerPosition(errors: { position: string | null }[]) {
  const map = new Map<string, number>();
  for (const e of errors) map.set(e.position ?? 'otra', (map.get(e.position ?? 'otra') ?? 0) + 1);
  return map;
}

export default async function PlayerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ temporada?: string }>;
}) {
  const { id } = await params;
  const { temporada } = await searchParams;
  
  // Rutas para agregar jugadores -> página pública de gestión
  if (id === 'new' || id === 'create' || id === 'add') {
    redirect('/players/manage');
  }
  
  const playerId = parseInt(id);
  
  const [player, data] = await Promise.all([getPlayerById(playerId), loadSeasonData(temporada)]);

  if (!player) {
    notFound();
  }

  // Todo de la temporada elegida, calculado desde las jugadas
  const ownAtBats = data.atBats.filter((ab) => ab.player_id === playerId);
  const stats = ownAtBats.length > 0 ? computeBattingStats(ownAtBats) : null;
  const pitching = seasonPitching(data.pitching, data.games).find((s) => s.playerId === playerId);
  const log = playerGameLog(playerId, data.games, data.atBats);
  const recent = lastGames(playerId, log, data.atBats, 5);
  const streak = hitStreak(log);
  const attendance = playerAttendance(playerId, data.attendance);
  const mvpGames = new Set(
    data.games
      .filter((g) => g.result !== null && gameMvp(g, data.atBats, data.pitching)?.playerId === playerId)
      .map((g) => g.id)
  );
  const ownErrors = data.fieldingErrors.filter((e) => e.player_id === playerId);
  const errorsInGame = (gameId: number) => ownErrors.filter((e) => e.game_id === gameId).length;
  const errorsByPosition = [...errorsByPlayerPosition(ownErrors)];

  // Promedio acumulado después de cada juego, del primero al último
  const shortDate = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
  const chronological = [...log].reverse();
  const trend = chronological.map(({ game, stats: line }, i) => {
    const soFar = chronological.slice(0, i + 1);
    const hits = soFar.reduce((sum, e) => sum + e.stats.hits, 0);
    const atBatsSoFar = soFar.reduce((sum, e) => sum + e.stats.at_bats, 0);
    return {
      label: shortDate(game.date),
      opponent: game.opponent,
      avg: atBatsSoFar > 0 ? hits / atBatsSoFar : 0,
      hits: line.hits,
      atBats: line.at_bats,
    };
  });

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

        {/* Temporada */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">{data.seasonLabel}</p>
          <SeasonSelect seasons={data.seasons} season={data.season} basePath={`/players/${playerId}`} />
        </div>

        {/* Últimos juegos, racha y asistencia */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card className="border-0 bg-card shadow-xl md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-xl">Últimos {recent.games || 5} juegos</CardTitle>
              <CardDescription>Cómo viene bateando</CardDescription>
            </CardHeader>
            <CardContent>
              {recent.games === 0 ? (
                <p className="text-sm text-muted-foreground">Todavía no batea en esta temporada.</p>
              ) : (
                <div className="grid grid-cols-3 gap-3 text-center sm:grid-cols-5">
                  {[
                    ['AVG', formatAverage(recent.stats.batting_average)],
                    ['H-VB', `${recent.stats.hits}-${recent.stats.at_bats}`],
                    ['HR', recent.stats.home_runs],
                    ['CI', recent.stats.rbi],
                    ['Racha de hit', streak > 0 ? `${streak} ${streak === 1 ? 'juego' : 'juegos'}` : '-'],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-muted p-3">
                      <p className="font-scoreboard text-xl">{value}</p>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          <Card className="border-0 bg-card shadow-xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-xl">Asistencia</CardTitle>
              <CardDescription>De los juegos en que se pasó lista</CardDescription>
            </CardHeader>
            <CardContent>
              {attendance.pct === null ? (
                <p className="text-sm text-muted-foreground">Aún no se ha pasado lista en esta temporada.</p>
              ) : (
                <>
                  <p className="font-scoreboard text-4xl">{Math.round(attendance.pct * 100)}%</p>
                  <p className="text-sm text-muted-foreground">
                    Vino a {attendance.attended} de {attendance.games} · llegó temprano {attendance.early}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
          <Card className="border-0 bg-card shadow-xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-xl">Defensa</CardTitle>
              <CardDescription>Errores cometidos en el campo</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="font-scoreboard text-4xl">{ownErrors.length}</p>
              <p className="text-sm text-muted-foreground">
                {ownErrors.length === 0
                  ? 'Sin errores en esta temporada'
                  : `${log.length > 0 ? (ownErrors.length / log.length).toFixed(1) : ownErrors.length} por juego · ${errorsByPosition
                      .map(([pos, n]) => `${n} en ${pos}`)
                      .join(', ')}`}
              </p>
            </CardContent>
          </Card>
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
                  <Link href={`/stats/pitchers?temporada=${data.season}`}>Ver todos los pitchers</Link>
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
                    {formatAverage(stats.batting_average)}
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
                    <StatItem label="Carreras" value={stats.runs} />
                    <StatItem label="Jugador del juego" value={mvpGames.size} />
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
                      value={formatAverage(stats.batting_average)}
                      highlight
                    />
                    <StatItem 
                      label="OBP" 
                      value={formatAverage(stats.on_base_percentage)}
                      highlight
                    />
                    <StatItem 
                      label="SLG" 
                      value={formatAverage(stats.slugging_percentage)}
                      highlight
                    />
                    <StatItem 
                      label="OPS" 
                      value={formatAverage(ops(stats))}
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

            {/* Tendencia */}
            {trend.length >= 2 && (
              <Card className="border-0 shadow-xl bg-card">
                <CardHeader>
                  <CardTitle className="text-2xl">Cómo ha ido su promedio</CardTitle>
                  <CardDescription>Promedio acumulado después de cada juego</CardDescription>
                </CardHeader>
                <CardContent>
                  <PlayerTrendChart points={trend} />
                </CardContent>
              </Card>
            )}

            {/* Juego por juego */}
            <Card className="border-0 shadow-xl bg-card">
              <CardHeader>
                <CardTitle className="text-2xl">Juego por juego</CardTitle>
                <CardDescription>Del más reciente al más antiguo</CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-sm">
                  <thead>
                    <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="pb-2 text-left font-medium">Fecha</th>
                      <th className="pb-2 text-left font-medium">Rival</th>
                      <th className="pb-2 text-center font-medium">Res.</th>
                      {['H-VB', 'C', '2B', '3B', 'HR', 'CI', 'BB', 'K', 'E'].map((h) => (
                        <th key={h} className="pb-2 text-center font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {log.map(({ game, stats: line }) => (
                      <tr key={game.id} className="border-t">
                        <td className="py-2 whitespace-nowrap">
                          {new Date(`${game.date}T00:00:00`).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
                        </td>
                        <td className="py-2">
                          <Link href={`/games/${game.id}/scorecard`} className="font-semibold hover:text-primary hover:underline">
                            {game.location === 'away' ? '@ ' : 'vs '}
                            {game.opponent}
                          </Link>
                        </td>
                        <td className="py-2 text-center font-scoreboard">
                          {game.result ? `${game.result === 'T' ? 'E' : game.result === 'W' ? 'G' : 'P'} ${game.score_us}-${game.score_them}` : 'En curso'}
                          {mvpGames.has(game.id) && <span title="Jugador del juego"> 🏆</span>}
                        </td>
                        {[`${line.hits}-${line.at_bats}`, line.runs, line.doubles, line.triples, line.home_runs, line.rbi, line.walks, line.strikeouts, errorsInGame(game.id)].map(
                          (v, i) => (
                            <td key={i} className="py-2 text-center font-scoreboard">
                              {v}
                            </td>
                          )
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            {/* Chart */}
            <PlayerStatsChart stats={stats} />

          </>
        ) : (
          <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
            <CardContent className="py-16 text-center">
              <Award className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-bold mb-2">Sin turnos al bat</h3>
              <p className="text-muted-foreground">
                Todavía no batea en {data.season === 'todas' ? 'ningún juego' : `la temporada ${data.season}`}. Sus números
                aparecen solos cuando se anotan sus turnos en el scorecard.
              </p>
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