// src/app/games/[id]/confirmar/page.tsx
// Página para el grupo de WhatsApp: cada jugador marca si va o no va al juego.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getGameById, getGameRsvps, getPlayers } from '@/lib/supabase-queries';
import { RsvpBoard } from '@/components/RsvpBoard';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

const longDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const game = await getGameById(parseInt(id, 10));
  if (!game) return { title: 'Confirmar asistencia' };
  const title = `¿Vas al juego vs ${game.opponent}?`;
  return { title, description: `${longDate(game.date)}. Toca tu nombre y marca si vas.`, openGraph: { title } };
}

export default async function ConfirmPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gameId = parseInt(id, 10);
  const [game, players, rsvps] = await Promise.all([getGameById(gameId), getPlayers(), getGameRsvps(gameId)]);
  if (!game) notFound();

  return (
    <div className="container mx-auto max-w-2xl space-y-6 px-4 py-8">
      <Button asChild variant="ghost" size="sm" className="gap-2">
        <Link href="/games">
          <ArrowLeft className="h-4 w-4" />
          Juegos
        </Link>
      </Button>
      <div>
        <p className="font-display text-sm uppercase tracking-[0.3em] text-muted-foreground">Confirmar asistencia</p>
        <h1 className="text-3xl font-black uppercase">
          {game.location === 'away' ? '@ ' : 'vs '}
          {game.opponent}
        </h1>
        <p className="capitalize text-muted-foreground">{longDate(game.date)}</p>
      </div>
      <RsvpBoard
        gameId={gameId}
        opponent={game.opponent}
        date={longDate(game.date)}
        players={(players as { id: number; name: string; number: number }[]).map(({ id, name, number }) => ({ id, name, number }))}
        initial={rsvps}
        closed={game.result !== null}
      />
    </div>
  );
}
