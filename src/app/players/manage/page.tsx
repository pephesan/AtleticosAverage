// src/app/players/manage/page.tsx
// Página pública: cualquier jugador puede agregarse, editarse o eliminarse.
import Link from 'next/link';
import { getPlayers, getPlayerStats } from '@/lib/supabase-queries';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { RosterManager } from '@/components/admin/RosterManager';
import { IconBadge } from '@/components/IconBadge';
import { HelmetIcon } from '@/components/icons/baseball';

export const dynamic = 'force-dynamic';

export default async function ManagePlayersPage() {
  const players = await getPlayers();
  const playerStats = await getPlayerStats();

  return (
    <div className="min-h-screen">
      <div className="container mx-auto px-4 py-8 space-y-8">
        
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <Link href="/players">
              <Button variant="ghost" className="mb-4 gap-2">
                <ArrowLeft className="w-4 h-4" />
                Volver a Jugadores
              </Button>
            </Link>
            <div className="flex items-center gap-3 mb-2">
              <IconBadge tone="leather" size="lg">
                <HelmetIcon />
              </IconBadge>
              <h1 className="text-4xl md:text-5xl font-black uppercase text-foreground">
                Agregar o editar jugadores
              </h1>
            </div>
            <p className="text-muted-foreground text-lg ml-16">
              Agrégate al roster o actualiza tus datos
            </p>
          </div>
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

        {/* Alta rápida, alta múltiple y borrado por selección */}
        <RosterManager players={players} stats={playerStats} />

      </div>
    </div>
  );
}