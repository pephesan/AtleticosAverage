// src/app/games/[id]/boxscore/route.tsx
// Imagen del box score de un juego, para compartir.
import { supabase } from '@/lib/supabase';
import { renderBoxScore, type BoxScoreAtBat } from '@/lib/boxscore-image';
import type { PitchingEvent } from '@/lib/pitching';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const gameId = parseInt(id, 10);

  const [gameRes, atBatsRes, pitchingRes, playersRes, errorsRes] = await Promise.all([
    supabase.from('games').select('*').eq('id', gameId).maybeSingle(),
    supabase
      .from('at_bats')
      .select('id, game_id, player_id, inning, batting_order, result_type, runs_scored, rbis, stolen_base')
      .eq('game_id', gameId)
      .order('id'),
    supabase.from('pitching_events').select('id, game_id, player_id, inning, event').eq('game_id', gameId).order('id'),
    supabase.from('players').select('id, name, number'),
    supabase.from('fielding_errors').select('id').eq('game_id', gameId),
  ]);

  const game = gameRes.data;
  if (!game) return new Response('Juego no encontrado', { status: 404 });

  const logo = new URL('/images/logo.png', request.url).toString();
  return renderBoxScore({
    game,
    atBats: (atBatsRes.data ?? []) as BoxScoreAtBat[],
    pitching: (pitchingRes.data ?? []) as PitchingEvent[],
    players: playersRes.data ?? [],
    logo,
    errors: errorsRes.data?.length ?? 0,
  });
}

