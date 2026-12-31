// src/components/scorecard/ScorecardView.tsx
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Flag, HelpCircle, ListOrdered } from 'lucide-react';
import {
  getAtBats,
  getGameAttendance,
  getGameById,
  getGameLineup,
  getPlayers,
  getPitchingEvents,
  getFieldingErrors,
  getPlayerStats,
  getSubstitutions,
  recalculateAllPlayerStats,
  getGameRsvps,
  type GameRsvp,
} from '@/lib/supabase-queries';
import { queuedDelete, queuedUpdate, subscribeOutbox, outboxState, withPending } from '@/lib/offline-queue';
import { OfflineBanner } from './OfflineBanner';
import { ShareLiveButton } from './ShareLiveButton';
import { supabase } from '@/lib/supabase';
import { currentOpponentInning, pitchersInOrder, pitchingLine, type PitchingEvent } from '@/lib/pitching';
import type { AttendanceEntry, BattingStats } from '@/lib/auto-lineup';
import { activePlayerAt, currentInning, decodeScored, getResultDef, isHit, runsInInning, totalRuns, type AtBat, type LineupEntry, type ScorePlayer, type Substitution } from '@/lib/scorecard';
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
import { PitchingBox, PitchingPanel } from './PitchingPanel';
import { InningChangeDialog, halfOf, type HalfSummary } from './InningChangeDialog';
import { Linescore } from './Linescore';
import { ShareBoxScoreButton } from './ShareBoxScoreButton';
import { DefensePanel } from './DefensePanel';
import { MvpCard } from './MvpCard';
import { LiveDiamond } from './LiveDiamond';
import { LiveFeed } from './LiveFeed';
import { celebrate } from '@/components/Celebration';
import type { FieldingError } from '@/lib/defense';

interface Game {
  id: number;
  date: string;
  opponent: string;
  location: 'home' | 'away';
  score_us: number | null;
  score_them: number | null;
  result: 'W' | 'L' | 'T' | null;
  winning_pitcher_id?: number | null;
  losing_pitcher_id?: number | null;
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
  const [pitching, setPitching] = useState<PitchingEvent[]>([]);
  const [fieldingErrors, setFieldingErrors] = useState<FieldingError[]>([]);
  const [rsvps, setRsvps] = useState<GameRsvp[]>([]);
  // Quién batea ahora: nosotros (anotar turnos) o el rival (anotar pitcheo)
  const [side, setSide] = useState<'us' | 'them'>('us');
  // Pantalla de cambio de entrada al tercer out
  const [halfEnd, setHalfEnd] = useState<{ side: 'us' | 'them'; inning: number } | null>(null);
  const sideChosen = useRef(false);
  const [loading, setLoading] = useState(true);

  const [editingLineup, setEditingLineup] = useState(false);
  const [target, setTarget] = useState<ScoringTarget | null>(null);
  const [editingPlay, setEditingPlay] = useState<AtBat | null>(null);
  const [substitution, setSubstitution] = useState<{ battingOrder?: number; inning: number; playerInId?: number } | null>(null);
  const [finishing, setFinishing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  // Lo último que trajo la base: sin señal se muestra esto + lo pendiente
  const serverRef = useRef<{ atBats: AtBat[]; pitching: PitchingEvent[]; errors: FieldingError[] } | null>(null);

  const showWithPending = useCallback(
    (server: { atBats: AtBat[]; pitching: PitchingEvent[]; errors: FieldingError[] }) => {
      setAtBats(withPending('at_bats', id, server.atBats));
      setPitching(withPending('pitching_events', id, server.pitching));
      setFieldingErrors(withPending('fielding_errors', id, server.errors));
    },
    [id]
  );

  // Recarga los datos sin mostrar la pantalla de carga (solo la primera vez)
  const loadData = useCallback(async () => {
    // Sin señal: no se puede preguntar a la base, se muestra lo que ya había
    if (serverRef.current && typeof navigator !== 'undefined' && !navigator.onLine) {
      showWithPending(serverRef.current);
      return;
    }
    try {
      const [
        gameData,
        lineupData,
        atBatsData,
        playersData,
        substitutionsData,
        attendanceData,
        statsData,
        pitchingData,
        errorsData,
      ] =
        await Promise.all([
          getGameById(id),
          getGameLineup(id),
          getAtBats(id),
          getPlayers(),
          getSubstitutions(id),
          getGameAttendance(id),
          getPlayerStats(),
          getPitchingEvents(id),
          getFieldingErrors(id),
        ]);
      const cacheKey = `atleticos-scorecard-${id}`;
      let bundle = {
        game: gameData as Game | null,
        lineup: lineupData as LineupEntry[],
        atBats: atBatsData as AtBat[],
        players: playersData as RosterPlayer[],
        substitutions: substitutionsData as Substitution[],
        attendance: attendanceData as AttendanceEntry[],
        stats: statsData as BattingStats[],
        pitching: pitchingData as PitchingEvent[],
        errors: errorsData as FieldingError[],
      };
      if (gameData) {
        // Copia en el celular para poder abrir el juego sin señal
        try {
          localStorage.setItem(cacheKey, JSON.stringify(bundle));
        } catch {
          // Sin espacio: no pasa nada, solo no habrá copia
        }
      } else {
        // No llegó ni el juego: la conexión falló. No borrar lo que hay en pantalla
        if (serverRef.current) {
          showWithPending(serverRef.current);
          return;
        }
        const cached = localStorage.getItem(cacheKey);
        if (cached) bundle = JSON.parse(cached) as typeof bundle;
      }
      serverRef.current = { atBats: bundle.atBats, pitching: bundle.pitching, errors: bundle.errors };
      setGame(bundle.game);
      setLineup(bundle.lineup);
      setPlayers(bundle.players);
      setSubstitutions(bundle.substitutions);
      setAttendance(bundle.attendance);
      setStats(bundle.stats);
      showWithPending(serverRef.current);

      // La primera vez, empezar con el equipo al que le toca batear.
      // El visitante batea primero en cada inning.
      if (!sideChosen.current && bundle.game) {
        sideChosen.current = true;
        const ours = currentInning(bundle.atBats);
        const theirs = currentOpponentInning(bundle.pitching);
        const weBatFirst = bundle.game.location === 'away';
        setSide(weBatFirst ? (ours <= theirs ? 'us' : 'them') : theirs <= ours ? 'them' : 'us');
      }
    } catch (error) {
      console.error('Error cargando el scorecard:', error);
    } finally {
      setLoading(false);
    }
  }, [id, showWithPending]);

  // Cuando se termina de subir lo pendiente, recargar desde la base
  useEffect(() => {
    let pending = outboxState().pending;
    return subscribeOutbox(() => {
      const now = outboxState().pending;
      if (now < pending && now === 0) void loadData();
      pending = now;
    });
  }, [loadData]);

  // Marcador en vivo: mientras el juego no termina, cada cambio que guarda el
  // anotador llega al instante a quien está viendo (Supabase Realtime). Por si
  // eso falla, quien solo ve también recarga cada 20 segundos.
  const gameLoaded = !!game;
  const gameOver = !!game && game.result !== null;
  const live = gameLoaded && !gameOver && (atBats.length > 0 || pitching.length > 0);
  const [realtime, setRealtime] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!gameLoaded || gameOver) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Agrupar ráfagas de cambios (una jugada puede tocar varias filas)
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void loadData().then(() => setUpdatedAt(new Date()));
      }, 700);
    };
    const channel = supabase.channel(`juego-${id}`);
    for (const table of ['at_bats', 'pitching_events', 'fielding_errors', 'player_substitutions', 'game_lineups']) {
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table, filter: `game_id=eq.${id}` }, refresh);
      channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table, filter: `game_id=eq.${id}` }, refresh);
      // Al borrar solo llega el id, sin el juego: se recarga igual (son pocos juegos a la vez)
      channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, refresh);
    }
    channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${id}` }, refresh);
    channel.subscribe((status) => setRealtime(status === 'SUBSCRIBED'));
    return () => {
      clearTimeout(timer);
      setRealtime(false);
      void supabase.removeChannel(channel);
    };
  }, [id, gameLoaded, gameOver, loadData]);

  useEffect(() => {
    if (isAuthenticated || !gameLoaded || gameOver) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void loadData().then(() => setUpdatedAt(new Date()));
    }, realtime ? 30_000 : 20_000);
    return () => clearInterval(timer);
  }, [isAuthenticated, gameLoaded, gameOver, realtime, loadData]);

  // Celebraciones: jonrón nuevo y victoria. No en la primera carga (solo lo que
  // pasa mientras la página está abierta), y una sola vez por jugada aunque se
  // recargue o la jugada cambie de id al subirse desde el celular.
  const seenHomeRuns = useRef<Set<string> | null>(null);
  const seenResult = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!game) return;
    const hrKey = (ab: AtBat) => `${ab.player_id}:${ab.inning}:${ab.batting_order}`;
    const homeRuns = atBats.filter((ab) => (getResultDef(ab.result_type)?.code ?? ab.result_type) === 'HR');
    if (seenHomeRuns.current === null) {
      seenHomeRuns.current = new Set(homeRuns.map(hrKey));
    } else {
      for (const ab of homeRuns) {
        const key = hrKey(ab);
        if (seenHomeRuns.current.has(key)) continue;
        seenHomeRuns.current.add(key);
        const p = ab.player ?? players.find((pl) => pl.id === ab.player_id);
        celebrate({ kind: 'hr', title: '¡Jonrón!', subtitle: p ? `#${p.number} ${p.name}` : undefined });
      }
    }
    if (seenResult.current !== undefined && seenResult.current === null && game.result === 'W') {
      celebrate({ kind: 'win', title: '¡Ganamos!', subtitle: `${game.score_us} - ${game.score_them} vs ${game.opponent}` });
    }
    seenResult.current = game.result;
  }, [game, atBats, players]);

  // Confirmaciones del grupo: no son críticas, se cargan aparte
  useEffect(() => {
    getGameRsvps(id).then(setRsvps);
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

  // Pitcher por defecto: el que juega de P en el lineup
  const lineupPitcher = lineup.find((l) => activePlayerAt(lineup, substitutions, l.batting_order, 1)?.position === 'P');
  const gamePitchers = pitchersInOrder(pitching)
    .map((pid) => players.find((p) => p.id === pid))
    .filter((p): p is RosterPlayer => !!p);

  const weBatFirst = game.location === 'away';

  // Si el juego ya se terminó, una corrección también actualiza las estadísticas
  const refreshAfterEdit = async () => {
    await loadData();
    if (game.result) {
      try {
        await recalculateAllPlayerStats();
      } catch (error) {
        console.error('Error recalculando estadísticas:', error);
      }
    }
  };

  // Resumen de la mitad de inning que acaba de terminar
  const halfSummary = (end: { side: 'us' | 'them'; inning: number }): HalfSummary => {
    if (end.side === 'them') {
      const line = pitchingLine(pitching.filter((e) => e.inning === end.inning));
      return { runs: line.runs, hits: line.hits, walks: line.walks + line.hitBatters, strikeouts: line.strikeouts };
    }
    const plays = atBats.filter((ab) => ab.inning === end.inning);
    return {
      runs: runsInInning(atBats, end.inning),
      hits: plays.filter((ab) => isHit(ab.result_type)).length,
      walks: plays.filter((ab) => ab.result_type === 'BB' || ab.result_type === 'HBP').length,
      strikeouts: plays.filter((ab) => ab.result_type === 'K').length,
    };
  };

  // "No fue out": quita la última jugada de esa mitad de inning y se queda del mismo lado
  const undoHalfEnd = async (end: { side: 'us' | 'them'; inning: number }) => {
    if (end.side === 'them') {
      const last = pitching.filter((e) => e.inning === end.inning).sort((a, b) => b.id - a.id)[0];
      if (last) {
        await queuedDelete('pitching_events', last.id);
        setPitching(pitching.filter((e) => e.id !== last.id));
      }
    } else {
      const last = atBats.filter((ab) => ab.inning === end.inning).sort((a, b) => b.id - a.id)[0];
      if (last) {
        await Promise.all(decodeScored(last.notes).map((abId) => queuedUpdate('at_bats', abId, { runs_scored: 0 })));
        await queuedDelete('at_bats', last.id);
        await loadData();
      }
    }
    setHalfEnd(null);
  };

  const continueAfterHalf = () => {
    if (!halfEnd) return;
    setSide(halfEnd.side === 'us' ? 'them' : 'us');
    setHalfEnd(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Para terminar el juego todo tiene que estar ya en la base
  const startFinishing = () => {
    if (outboxState().pending > 0) {
      window.alert('Todavía hay jugadas guardadas solo en este celular. Espera a que se suban (necesitas señal) y luego termina el juego.');
      return;
    }
    setFinishing(true);
  };

  const pickCell = (inning: number, battingOrder: number) => {
    setSide('us');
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
              <h1 className="flex flex-wrap items-center gap-3 text-3xl font-black uppercase">
                <span>
                  {game.location === 'away' ? '@ ' : 'vs '}
                  {game.opponent}
                </span>
                {live && (
                  <span className="flex items-center gap-1.5 rounded-full bg-loss px-3 py-1 text-xs font-bold tracking-wider text-white">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-white" aria-hidden />
                    En vivo
                  </span>
                )}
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

        {game.result && !isAuthenticated && <ShareBoxScoreButton gameId={id} opponent={game.opponent} />}

        {!game.result && !isAuthenticated && (live || realtime) && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Se actualiza solo{realtime ? ' al instante' : ' cada 20 segundos'}
            {updatedAt && ` · última jugada recibida ${updatedAt.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}`}
          </p>
        )}

        {isAuthenticated && lineup.length > 0 && !editingLineup && (
          <div className="flex flex-wrap gap-2">
            {game.result && <ShareBoxScoreButton gameId={id} opponent={game.opponent} />}
            {!game.result && <ShareLiveButton gameId={id} opponent={game.opponent} />}
            <Button variant="outline" className="gap-2" onClick={() => setEditingLineup(true)}>
              <ListOrdered className="h-4 w-4" />
              Editar lineup
            </Button>
            <Button className="gap-2 font-display uppercase tracking-wider" onClick={startFinishing} disabled={atBats.length === 0}>
              <Flag className="h-4 w-4" />
              Terminar juego
            </Button>
          </div>
        )}
      </div>

      <LiveFeed atBats={atBats} pitching={pitching} players={players} opponent={game.opponent} enabled={!isAuthenticated && !game.result} />

      {!game.result && lineup.length > 0 && (
        <LiveDiamond
          atBats={atBats}
          pitching={pitching}
          lineup={lineup}
          substitutions={substitutions}
          players={players}
          opponent={game.opponent}
          weBatFirst={game.location === 'away'}
          side={isAuthenticated ? side : undefined}
        />
      )}

      <Linescore
        atBats={atBats}
        errors={fieldingErrors.length}
        pitching={pitching}
        opponent={game.opponent}
        weBatFirst={game.location === 'away'}
        theirFinalRuns={game.score_them}
      />

      {game.result && <MvpCard game={game} atBats={atBats} pitching={pitching} players={players} />}

      {showLineupBuilder ? (
        <LineupSelector
          gameId={id}
          players={players}
          existingLineup={lineup}
          hasAtBats={atBats.length > 0}
          attendance={attendance}
          onAttendanceChange={setAttendance}
          rsvps={rsvps}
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
                  rsvps={rsvps}
                />
              </div>
            </details>
          )}

          {isAuthenticated && (
            <details open={atBats.length === 0 && pitching.length === 0} className="rounded-lg border-2 border-primary/30 bg-primary/5 px-4 py-3">
              <summary className="flex cursor-pointer items-center gap-2 font-display text-sm font-semibold uppercase tracking-wider">
                <HelpCircle className="h-4 w-4" />
                ¿Cómo se anota? Guía rápida
              </summary>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
                <li>
                  Arriba eliges <strong>quién está bateando</strong>: Atléticos o el rival. Al tercer out la app cambia sola de lado.
                </li>
                <li>
                  <strong>Cuando batea Atléticos</strong>, la app ya te dice quién batea. Toca lo que pasó (hit, out o llegó a base sin
                  hit), luego cuál fue, y toca el botón <strong>Guardar</strong>.
                </li>
                <li>
                  <strong>Cuando batea el rival</strong>, revisa quién está lanzando y toca lo que pasó con cada bateador: out,
                  ponche, hit, base por bolas o carrera. Se guarda al tocar.
                </li>
                <li>
                  ¿Te equivocaste? Toca <strong>Me equivoqué, deshacer</strong>. También puedes tocar cualquier jugada en la tabla
                  de abajo para corregirla.
                </li>
                <li>
                  Al final del juego toca <strong>Terminar juego</strong> (arriba a la derecha) para guardar el marcador y las
                  estadísticas.
                </li>
              </ol>
            </details>
          )}

          {isAuthenticated && <OfflineBanner />}

          {isAuthenticated && (
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label="Quién batea">
              {(
                [
                  ['us', 'Batea Atléticos', 'Anotar nuestros turnos'],
                  ['them', `Batea ${game.opponent}`, 'Anotar el pitcheo'],
                ] as const
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={side === value}
                  onClick={() => setSide(value)}
                  className={cn(
                    'rounded-md px-3 py-2 text-center transition-colors',
                    side === value ? 'bg-card shadow' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span className="block truncate font-display text-sm font-bold uppercase tracking-wider">{label}</span>
                  <span className="block text-xs text-muted-foreground">{hint}</span>
                </button>
              ))}
            </div>
          )}

          {isAuthenticated && side === 'them' && (
            <PitchingPanel
              gameId={id}
              opponent={game.opponent}
              players={players}
              defaultPitcherId={lineupPitcher ? activePlayerAt(lineup, substitutions, lineupPitcher.batting_order, 1)?.id : undefined}
              events={pitching}
              onChange={setPitching}
              onSideRetired={(inning) => setHalfEnd({ side: 'them', inning })}
              halfLabel={halfOf('them', weBatFirst) === 'alta' ? 'Alta' : 'Baja'}
              gameDate={game.date}
            />
          )}

          {isAuthenticated && side === 'them' && (
            <DefensePanel
              gameId={id}
              inning={currentOpponentInning(pitching)}
              lineup={lineup}
              substitutions={substitutions}
              roster={players}
              attendance={attendance}
              errors={fieldingErrors}
              onChange={setFieldingErrors}
              onSuggestChange={setSubstitution}
            />
          )}

          {isAuthenticated && side === 'us' && (
            <div ref={panelRef} className="scroll-mt-24">
              <LiveScoring
                gameId={id}
                lineup={lineup}
                atBats={atBats}
                substitutions={substitutions}
                target={target}
                onTargetChange={setTarget}
                onChanged={refreshAfterEdit}
                onSubstitute={(battingOrder, inning) => setSubstitution({ battingOrder, inning })}
                onSideRetired={(inning) => setHalfEnd({ side: 'us', inning })}
                halfLabel={halfOf('us', weBatFirst) === 'alta' ? 'Alta' : 'Baja'}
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
            onChanged={refreshAfterEdit}
          />

          <PitchingBox events={pitching} players={players} />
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
          initialPlayerInId={substitution.playerInId}
          onClose={() => setSubstitution(null)}
          onSaved={refreshAfterEdit}
        />
      )}

      {editingPlay && (
        <PlayEditor
          atBat={editingPlay}
          player={editingPlay.player ?? players.find((p) => p.id === editingPlay.player_id)}
          onClose={() => setEditingPlay(null)}
          onSaved={refreshAfterEdit}
        />
      )}

      {halfEnd && (
        <InningChangeDialog
          endedSide={halfEnd.side}
          inning={halfEnd.inning}
          weBatFirst={weBatFirst}
          opponent={game.opponent}
          summary={halfSummary(halfEnd)}
          ourRuns={totalRuns(atBats)}
          theirRuns={pitchingLine(pitching).runs}
          onContinue={continueAfterHalf}
          onUndo={() => undoHalfEnd(halfEnd)}
          onFinishGame={() => {
            setHalfEnd(null);
            startFinishing();
          }}
        />
      )}

      {finishing && (
        <FinishGameDialog
          gameId={id}
          opponent={game.opponent}
          ourRuns={totalRuns(atBats)}
          initialTheirRuns={pitching.length > 0 ? pitchingLine(pitching).runs : (game.score_them ?? 0)}
          runsFromPitching={pitching.length > 0}
          pitchers={gamePitchers}
          initialWinner={game.winning_pitcher_id ?? null}
          initialLoser={game.losing_pitcher_id ?? null}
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
