// src/app/admin/players/page.tsx
import Link from 'next/link';
import { getPlayers, getPlayerStats } from '@/lib/supabase-queries';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Users, ArrowLeft } from 'lucide-react';
import { AddPlayerDialog } from '@/components/admin/AddPlayerDialog';
import { EditPlayerDialog } from '@/components/admin/EditPlayerDialog';
import { DeletePlayerDialog } from '@/components/admin/DeletePlayerDialog';

export const dynamic = 'force-dynamic';

export default async function AdminPlayersPage() {
  const players = await getPlayers();
  const playerStats = await getPlayerStats();

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8 space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <Link href="/admin">
              <Button variant="ghost" className="mb-4 gap-2">
                <ArrowLeft className="w-4 h-4" />
                Volver al Panel
              </Button>
            </Link>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-3 rounded-2xl bg-leather text-leather-foreground">
                <Users className="w-8 h-8 text-white" />
              </div>
              <h1 className="text-4xl md:text-5xl font-black uppercase text-foreground">
                Gestión de Jugadores
              </h1>
            </div>
            <p className="text-muted-foreground text-lg ml-16">
              Administra el roster del equipo
            </p>
          </div>
          
          <AddPlayerDialog />
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="relative overflow-hidden border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
            <CardHeader className="relative z-10">
              <CardDescription className="text-scoreboard-muted text-sm font-medium">
                Total de Jugadores
              </CardDescription>
              <CardTitle className="text-5xl font-black">
                {players.length}
              </CardTitle>
            </CardHeader>
          </Card>
          
          <Card className="relative overflow-hidden border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
            <CardHeader className="relative z-10">
              <CardDescription className="text-scoreboard-muted text-sm font-medium">
                Con Estadísticas
              </CardDescription>
              <CardTitle className="text-5xl font-black">
                {playerStats.length}
              </CardTitle>
            </CardHeader>
          </Card>
          
          <Card className="relative overflow-hidden border-4 border-leather shadow-lg scoreboard-panel hover:scale-105 transition-transform duration-300">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16" />
            <CardHeader className="relative z-10">
              <CardDescription className="text-scoreboard-muted text-sm font-medium">
                Sin Estadísticas
              </CardDescription>
              <CardTitle className="text-5xl font-black">
                {players.length - playerStats.length}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Players List */}
        <Card className="border-0 shadow-xl bg-card backdrop-blur-xl">
          <CardHeader>
            <CardTitle className="text-2xl">Roster Completo</CardTitle>
            <CardDescription>
              {players.length} jugadores registrados
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4">
              {players.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground text-lg mb-4">
                    No hay jugadores registrados
                  </p>
                  <AddPlayerDialog />
                </div>
              ) : (
                players.map((player) => {
                  const stats = playerStats.find((s) => s.player_id === player.id);
                  
                  return (
                    <div
                      key={player.id}
                      className="relative group"
                    >
                      <Card className="relative border-2 hover:border-primary transition-all">
                        <CardContent className="pt-6">
                          <div className="flex items-center justify-between gap-4 flex-wrap">
                            {/* Player Info */}
                            <div className="flex items-center gap-4 flex-1 min-w-[250px]">
                              <div className="w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl text-leather-foreground bg-leather flex-shrink-0">
                                {player.number}
                              </div>
                              <div className="flex-1">
                                <h3 className="font-bold text-xl">{player.name}</h3>
                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                  <Badge variant="secondary">{player.position}</Badge>
                                  {stats ? (
                                    <Badge variant="outline" className="bg-win/10 text-win border-win/30">
                                      Con estadísticas
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="bg-clay/10 text-clay border-clay/30">
                                      Sin estadísticas
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Stats Preview */}
                            {stats && (
                              <div className="hidden lg:grid grid-cols-3 gap-6 text-center px-6 border-l border-border">
                                <div>
                                  <p className="text-2xl font-black text-primary">
                                    .{(stats.batting_average * 1000).toFixed(0)}
                                  </p>
                                  <p className="text-xs text-muted-foreground">AVG</p>
                                </div>
                                <div>
                                  <p className="text-2xl font-black text-primary">
                                    {stats.home_runs}
                                  </p>
                                  <p className="text-xs text-muted-foreground">HR</p>
                                </div>
                                <div>
                                  <p className="text-2xl font-black text-primary">
                                    {stats.rbi}
                                  </p>
                                  <p className="text-xs text-muted-foreground">RBI</p>
                                </div>
                              </div>
                            )}

                            {/* Actions */}
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <EditPlayerDialog player={player} />
                              <DeletePlayerDialog player={player} />
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}