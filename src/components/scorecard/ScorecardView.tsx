// src/components/scorecard/ScorecardView.tsx
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Flag, ListOrdered } from 'lucide-react';
import {
  getAtBats,
  getGameAttendance,
  getGameById,
  getGameLineup,
  getPlayers,
  getPlayerStats,
  getSubstitutions,
} from '@/lib/supabase-queries';
import type { AttendanceEntry, BattingStats } from '@/lib/auto-lineup';
import { activePlayerAt, currentInning, totalRuns, type AtBat, type LineupEntry, type ScorePlayer, type Substitution } from '@/lib/scorecard';
import { useAuth } from '@/hooks/useAuth';
import { IconBadge } from '@/components/IconBadge';
import { DiamondIcon } from '@/components/icons/baseball';
import { cn } from '@/lib/utils';
import { LineupSelector } from './LineupSelector';
import { ScorecardGrid } from './ScorecardGrid';
import { LiveScoring, type ScoringTarget } from './LiveScoring';
import { SubstitutionDialog } from './SubstitutionDialog';
import { PlayEditor } from './PlayEditor';
import { FinishGameDialog } from './FinishGameDialog';
import { AttendancePanel } from './AttendancePanel';

interface Game {
  id: number;
  date: string;
  opponent: string;
  location: 'home' | 'away';
  score_us: number | null;
  score_them: number | null;
  result: 'W' | 'L' | 'T' | null;
}

type RosterPlayer = ScorePlayer & { position?: string; secondary_positions?: string[] | null };

export function ScorecardView({ gameId }: { gameId: string }) {
  const id = parseInt(gameId, 10);
  const { isAuthenticated } = useAuth();
  const [game, setGame] = useState<Game | null>(null);
  const [lineup, setLineup] = useState<LineupEntry[]>([]);
  const [atBats, setAtBats] = useState<AtBat[]>([]);
  const [players, setPlayers] = useState<RosterPlayer[]>([]);
  const [substitutions, setSubstitutions] = useState<Substitution[]>([]);
  const [attendance, setAttendance] = useState<AttendanceEntry[]>([]);
  const [stats, setStats] = useState<BattingStats[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingLineup, setEditingLineup] = useState(false);
  const [target, setTarget] = useState<ScoringTarget | null>(null);
  const [editingPlay, setEditingPlay] = useState<AtBat | null>(null);
  const [substitution, setSubstitution] = useState<{ battingOrder?: number; inning: number } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Recarga los datos sin mostrar la pantalla de carga (solo la primera vez)
  const loadData = useCallback(async () => {
    try {
      const [gameData, lineupData, atBatsData, playersData, substitutionsData, attendanceData, statsData] =
        await Promise.all([
          getGameById(id),
          getGameLineup(id),
          getAtBats(id),
          getPlayers(),
          getSubstitutions(id),
          getGameAttendance(id),
          getPlayerStats(),
        ]);
      setGame(gameData);
      setLineup(lineupData as LineupEntry[]);
      setAtBats(atBatsData as AtBat[]);
      setPlayers(playersData as RosterPlayer[]);
      setSubstitutions(substitutionsData as Substitution[]);
      setAttendance(attendanceData as AttendanceEntry[]);
      setStats(statsData as BattingStats[]);
    } catch (error) {
      console.error('Error cargando el scorecard:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-16 w-16 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          <p className="text-muted-foreground">Cargando scorecard...</p>
        </div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="container mx-auto p-6">
        <p>Juego no encontrado</p>
      </div>
    );
  }

  const showLineupBuilder = isAuthenticated && (editingLineup || lineup.length === 0);
  const gameDate = new Date(`${game.date}T00:00:00`).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  // Banca: vinieron y no están jugando en el inning actual
  const inningNow = currentInning(atBats);
  const playingNow = new Set(
    lineup.map((l) => activePlayerAt(lineup, substitutions, l.batting_order, inningNow)?.id)
  );
  const benchNow = attendance
    .filter((a) => !playingNow.has(a.player_id))
    .map((a) => players.find((p) => p.id === a.player_id))
    .filter((p): p is RosterPlayer => !!p);

  const pickCell = (inning: number, battingOrder: number) => {
    setTarget({ inning, battingOrder });
    panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="container mx-auto space-y-6 px-4 py-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Button asChild variant="ghost" className="mb-2 gap-2">
            <Link href="/games">
              <ArrowLeft className="h-4 w-4" />
              Volver a Juegos
            </Link>
          </Button>
          <div className="flex items-center gap-3">
            <IconBadge tone="field" size="md">
              <DiamondIcon />
            </IconBadge>
            <div>
              <h1 className="text-3xl font-black uppercase">
                {game.location === 'away' ? '@ ' : 'vs '}
                {game.opponent}
              </h1>
              <p className="capitalize text-muted-foreground">{gameDate}</p>
            </div>
            {game.result && (
              <span
                className={cn(
                  'ml-2 rounded-md px-3 py-1 font-scoreboard text-lg',
                  game.result === 'W' && 'bg-win text-win-foreground',
                  game.result === 'L' && 'bg-loss text-loss-foreground',
                  game.result === 'T' && 'bg-neutral-state text-neutral-state-foreground'
                )}
              >
                {game.result === 'T' ? 'E' : game.result} {game.score_us}-{game.score_them}
              </span>
            )}
          </div>
        </div>

        {isAuthenticated && lineup.length > 0 && !editingLineup && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="gap-2" onClick={() => setEditingLineup(true)}>
              <ListOrdered className="h-4 w-4" />
              Editar lineup
            </Button>
            <Button className="gap-2 font-display uppercase tracking-wider" onClick={() => setFinishing(true)} disabled={atBats.length === 0}>
              <Flag className="h-4 w-4" />
              Terminar juego
            </Button>
          </div>
        )}
      </div>

      {showLineupBuilder ? (
        <LineupSelector
          gameId={id}
          players={players}
          existingLineup={lineup}
          hasAtBats={atBats.length > 0}
          attendance={attendance}
          onAttendanceChange={setAttendance}
          stats={stats}
          onSaved={async () => {
            await loadData();
            setEditingLineup(false);
          }}
          onCancel={lineup.length > 0 ? () => setEditingLineup(false) : undefined}
        />
      ) : lineup.length === 0 ? (
        <p className="rounded-lg border-2 border-dashed p-8 text-center text-muted-foreground">
          Todavía no hay lineup para este juego.
        </p>
      ) : (
        <>
          {isAuthenticated && (
            <details className="rounded-lg border-2 border-dashed border-border px-4 py-3">
              <summary className="cursor-pointer font-display text-sm font-semibold uppercase tracking-wider">
                Banca ({benchNow.length}) · asistencia ({attendance.length})
              </summary>
              <div className="mt-3 space-y-4">
                <div>
                  <p className="mb-2 text-xs text-muted-foreground">
                    En la banca, listos para entrar con <strong>Cambiar jugador</strong>:
                  </p>
                  {benchNow.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nadie en la banca.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {benchNow.map((p) => (
                        <span key={p.id} className="rounded-md border-2 border-border bg-card px-3 py-1.5 text-sm">
                          <span className="font-scoreboard text-muted-foreground">#{p.number}</span>{' '}
                          <span className="font-semibold">{p.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <AttendancePanel
                  gameId={id}
                  players={players}
                  attendance={attendance}
                  onChange={setAttendance}
                  lineupStarted
                />
              </div>
            </details>
          )}

          {isAuthenticated && (
            <div ref={panelRef} className="scroll-mt-24">
              <LiveScoring
                gameId={id}
                lineup={lineup}
                atBats={atBats}
                substitutions={substitutions}
                target={target}
                onTargetChange={setTarget}
                onChanged={loadData}
                onSubstitute={(battingOrder, inning) => setSubstitution({ battingOrder, inning })}
              />
            </div>
          )}

          <ScorecardGrid
            lineup={lineup}
            atBats={atBats}
            substitutions={substitutions}
            isAuthenticated={isAuthenticated}
            highlight={isAuthenticated ? target ?? undefined : undefined}
            onPickCell={pickCell}
            onEditPlay={setEditingPlay}
            onChanged={loadData}
          />
        </>
      )}

      {substitution && (
        <SubstitutionDialog
          gameId={id}
          lineup={lineup}
          substitutions={substitutions}
          allPlayers={players}
          attendance={attendance}
          initialBattingOrder={substitution.battingOrder}
          initialInning={substitution.inning}
          onClose={() => setSubstitution(null)}
          onSaved={loadData}
        />
      )}

      {editingPlay && (
        <PlayEditor
          atBat={editingPlay}
          player={editingPlay.player ?? players.find((p) => p.id === editingPlay.player_id)}
          onClose={() => setEditingPlay(null)}
          onSaved={loadData}
        />
      )}

      {finishing && (
        <FinishGameDialog
          gameId={id}
          opponent={game.opponent}
          ourRuns={totalRuns(atBats)}
          initialTheirRuns={game.score_them ?? 0}
          onClose={() => setFinishing(false)}
          onSaved={loadData}
        />
      )}

      {isAuthenticated && lineup.length > 0 && atBats.length === 0 && !editingLineup && (
        <p className="text-center text-sm text-muted-foreground">
          Inning {currentInning(atBats)}: elige arriba qué hizo el primer bateador.
        </p>
      )}
    </div>
  );
}
