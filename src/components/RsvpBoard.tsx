// src/components/RsvpBoard.tsx
// Cada jugador busca su nombre y toca "Voy" o "No voy". Se guarda al instante.
'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { setGameRsvp, type GameRsvp, type RsvpStatus } from '@/lib/supabase-queries';
import { cn } from '@/lib/utils';
import { Check, Search, Share2, X } from 'lucide-react';

interface Player {
  id: number;
  name: string;
  number: number;
}

export function RsvpBoard({
  gameId,
  opponent,
  date,
  players,
  initial,
  closed,
}: {
  gameId: number;
  opponent: string;
  date: string;
  players: Player[];
  initial: GameRsvp[];
  /** Juego terminado: solo se muestra quién confirmó */
  closed: boolean;
}) {
  const [rsvps, setRsvps] = useState<GameRsvp[]>(initial);
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const statusOf = (id: number) => rsvps.find((r) => r.player_id === id)?.status ?? null;
  const going = rsvps.filter((r) => r.status === 'yes').length;
  const notGoing = rsvps.filter((r) => r.status === 'no').length;
  const pending = players.length - going - notGoing;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...players]
      .filter((p) => !q || p.name.toLowerCase().includes(q) || String(p.number) === q)
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [players, query]);

  const answer = async (player: Player, status: RsvpStatus) => {
    // Tocar otra vez la misma respuesta la quita
    const next = statusOf(player.id) === status ? null : status;
    setSavingId(player.id);
    setError(null);
    try {
      const saved = await setGameRsvp(gameId, player.id, next);
      setRsvps((prev) => [...prev.filter((r) => r.player_id !== player.id), ...(saved ? [saved] : [])]);
    } catch (e) {
      console.error('Error guardando la confirmación:', e);
      setError('No se pudo guardar. Revisa tu internet e intenta de nuevo.');
    } finally {
      setSavingId(null);
    }
  };

  const share = async () => {
    const url = window.location.href;
    const text = `⚾ Juego ${date} vs ${opponent}. Confirma si vas aquí:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `¿Vas al juego vs ${opponent}?`, text, url });
        return;
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    await navigator.clipboard?.writeText(url).then(() => setCopied(true)).catch(() => undefined);
  };

  return (
    <div className="space-y-5">
      {/* Conteo */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-win/10 p-3">
          <p className="font-scoreboard text-3xl text-win">{going}</p>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Van</p>
        </div>
        <div className="rounded-xl bg-loss/10 p-3">
          <p className="font-scoreboard text-3xl text-loss">{notGoing}</p>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">No van</p>
        </div>
        <div className="rounded-xl bg-muted p-3">
          <p className="font-scoreboard text-3xl">{pending}</p>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Sin responder</p>
        </div>
      </div>
      {going > 0 && going < 9 && !closed && (
        <p className="rounded-md bg-gold/20 px-3 py-2 text-sm font-medium">Faltan {9 - going} para completar los 9.</p>
      )}

      {!closed && (
        <Button variant="outline" className="w-full gap-2" onClick={share}>
          <Share2 className="h-4 w-4" />
          {copied ? 'Link copiado' : 'Mandar al grupo de WhatsApp'}
        </Button>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Busca tu nombre o número"
          className="h-12 pl-9 text-base"
          aria-label="Buscar jugador"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-sm font-medium text-loss">
          {error}
        </p>
      )}

      <ul className="divide-y rounded-xl border">
        {visible.map((p) => {
          const status = statusOf(p.id);
          return (
            <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className={cn('min-w-0 truncate', status ? 'font-semibold' : 'text-muted-foreground')}>
                <span className="mr-2 font-scoreboard text-muted-foreground">#{p.number}</span>
                {p.name}
              </span>
              {closed ? (
                <span className="text-sm">{status === 'yes' ? 'Fue' : status === 'no' ? 'No fue' : '-'}</span>
              ) : (
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    variant={status === 'yes' ? 'default' : 'outline'}
                    className={cn('min-h-11 gap-1', status === 'yes' && 'bg-win text-white hover:bg-win/90')}
                    onClick={() => answer(p, 'yes')}
                    disabled={savingId === p.id}
                    aria-pressed={status === 'yes'}
                  >
                    <Check className="h-4 w-4" />
                    Voy
                  </Button>
                  <Button
                    size="sm"
                    variant={status === 'no' ? 'default' : 'outline'}
                    className={cn('min-h-11 gap-1', status === 'no' && 'bg-loss text-white hover:bg-loss/90')}
                    onClick={() => answer(p, 'no')}
                    disabled={savingId === p.id}
                    aria-pressed={status === 'no'}
                  >
                    <X className="h-4 w-4" />
                    No voy
                  </Button>
                </div>
              )}
            </li>
          );
        })}
        {visible.length === 0 && <li className="px-4 py-6 text-center text-muted-foreground">No hay nadie con ese nombre.</li>}
      </ul>
    </div>
  );
}
