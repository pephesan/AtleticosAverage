// src/lib/boxscore-image.tsx
// Dibuja la imagen del box score (PNG vertical, ideal para WhatsApp):
// resultado, pizarra por inning, bateo de cada jugador y pitcheo.
import { ImageResponse } from 'next/og';
import { computeBattingStats } from '@/lib/batting';
import { formatInnings, pitchersInOrder, pitchingLine, type PitchingEvent } from '@/lib/pitching';
import { linescore, type SeasonAtBat } from '@/lib/team-stats';
import { gameMvp } from '@/lib/awards';

const C = {
  board: '#0f2a20',
  boardLine: '#24453a',
  text: '#f4ecd8',
  muted: '#a9b8b0',
  gold: '#efb321',
  win: '#3fb26b',
  loss: '#e0584f',
  tie: '#a9b8b0',
};

const WIDTH = 1080;
const HEIGHT = 1350;

export type BoxScoreAtBat = SeasonAtBat & { id: number; batting_order: number };

export interface BoxScoreData {
  game: {
    id?: number;
    date: string;
    opponent: string;
    location: 'home' | 'away';
    score_us: number | null;
    score_them: number | null;
    result: 'W' | 'L' | 'T' | null;
    winning_pitcher_id?: number | null;
    losing_pitcher_id?: number | null;
  };
  atBats: BoxScoreAtBat[];
  pitching: PitchingEvent[];
  players: { id: number; name: string; number: number }[];
  /** URL o data URI del logo */
  logo: string;
  /** Errores de nuestra defensa */
  errors?: number;
}

/** Dibuja la imagen del box score (separado de la carga para poder probarlo) */
export function renderBoxScore({ game, atBats, pitching, players, logo, errors = 0 }: BoxScoreData) {
  const playerOf = (pid: number) => players.find((p) => p.id === pid);

  const weBatFirst = game.location === 'away';
  const board = linescore(atBats, pitching);
  const theirRuns = game.score_them ?? board.them.totalRuns;
  const ourRuns = game.score_us ?? board.us.totalRuns;
  const result: 'W' | 'L' | 'T' | null = game.result;
  const resultText = result === 'W' ? 'GANAMOS' : result === 'L' ? 'PERDIMOS' : result === 'T' ? 'EMPATE' : 'EN JUEGO';
  const resultColor = result === 'W' ? C.win : result === 'L' ? C.loss : C.tie;
  const date = new Date(`${game.date}T00:00:00`).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Bateadores en el orden en que aparecieron
  const batterIds = [
    ...new Set([...atBats].sort((a, b) => a.batting_order - b.batting_order || a.id - b.id).map((ab) => ab.player_id)),
  ];
  const batters = batterIds.map((pid) => ({
    player: playerOf(pid),
    line: computeBattingStats(atBats.filter((ab) => ab.player_id === pid)),
  }));
  const pitchers = pitchersInOrder(pitching).map((pid) => ({
    player: playerOf(pid),
    line: pitchingLine(pitching.filter((e) => e.player_id === pid)),
    decision: game.winning_pitcher_id === pid ? 'G' : game.losing_pitcher_id === pid ? 'P' : '',
  }));

  const teams = [
    { name: 'ATLÉTICOS', row: board.us, runs: ourRuns, ours: true },
    { name: game.opponent.toUpperCase(), row: { ...board.them, totalRuns: theirRuns }, runs: theirRuns, ours: false },
  ];
  if (!weBatFirst) teams.reverse();

  // Si hay muchos bateadores, filas más compactas para que quepan
  const rowHeight = batters.length > 12 ? 34 : 40;
  const gameId = game.id ?? atBats[0]?.game_id ?? pitching[0]?.game_id ?? 0;
  const mvp = result ? gameMvp({ id: gameId, winning_pitcher_id: game.winning_pitcher_id ?? null }, atBats, pitching) : null;
  const mvpPlayer = mvp ? playerOf(mvp.playerId) : undefined;

  const cell = (width: number, align: 'left' | 'center' = 'center') => ({
    display: 'flex',
    width,
    justifyContent: align === 'left' ? 'flex-start' : 'center',
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: WIDTH,
          height: HEIGHT,
          display: 'flex',
          flexDirection: 'column',
          background: C.board,
          color: C.text,
          padding: 56,
          fontSize: 26,
        }}
      >
        {/* Encabezado */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={120} height={120} alt="" />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 30, color: C.muted, letterSpacing: 4 }}>
              {game.location === 'away' ? 'VISITANTE' : 'LOCAL'} · {date.toUpperCase()}
            </div>
            <div style={{ display: 'flex', fontSize: 56, fontWeight: 700 }}>
              Atléticos {game.location === 'away' ? '@' : 'vs'} {game.opponent}
            </div>
          </div>
        </div>

        {/* Resultado */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 36 }}>
          <div
            style={{
              display: 'flex',
              background: resultColor,
              color: C.board,
              fontSize: 40,
              fontWeight: 700,
              padding: '10px 28px',
              borderRadius: 12,
              letterSpacing: 4,
            }}
          >
            {resultText}
          </div>
          <div style={{ display: 'flex', fontSize: 110, fontWeight: 700, color: C.gold }}>
            {ourRuns} - {theirRuns}
          </div>
        </div>

        {/* Jugador del juego */}
        {mvp && mvpPlayer && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 24, fontSize: 28 }}>
            <div style={{ display: 'flex', color: C.gold, fontWeight: 700, letterSpacing: 3 }}>JUGADOR DEL JUEGO</div>
            <div style={{ display: 'flex' }}>
              #{mvpPlayer.number} {mvpPlayer.name.slice(0, 22)}
            </div>
            <div style={{ display: 'flex', color: C.muted, fontSize: 24 }}>{mvp.summary.slice(0, 34)}</div>
          </div>
        )}

        {/* Pizarra */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginTop: 32,
            border: `3px solid ${C.boardLine}`,
            borderRadius: 14,
            padding: '12px 18px',
          }}
        >
          <div style={{ display: 'flex', color: C.muted, fontSize: 22 }}>
            <div style={cell(200, 'left')}>EQUIPO</div>
            {board.us.runs.map((_, i) => (
              <div key={i} style={cell(52)}>
                {i + 1}
              </div>
            ))}
            <div style={cell(64)}>C</div>
            <div style={cell(64)}>H</div>
            <div style={cell(64)}>E</div>
          </div>
          {teams.map((t) => (
            <div key={t.name} style={{ display: 'flex', marginTop: 8, fontSize: 30, color: t.ours ? C.gold : C.text }}>
              <div style={{ ...cell(200, 'left'), overflow: 'hidden' }}>{t.name.slice(0, 11)}</div>
              {t.row.runs.map((r, i) => (
                <div key={i} style={{ ...cell(52), color: C.text }}>
                  {r === null ? '' : String(r)}
                </div>
              ))}
              <div style={{ ...cell(64), fontWeight: 700 }}>{t.runs}</div>
              <div style={{ ...cell(64), color: C.text }}>{t.ours || pitching.length > 0 ? t.row.hits : '-'}</div>
              <div style={{ ...cell(64), color: C.text }}>{t.ours ? String(errors) : '-'}</div>
            </div>
          ))}
        </div>

        {/* Bateo */}
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 30, flexGrow: 1 }}>
          <div style={{ display: 'flex', color: C.muted, fontSize: 22, borderBottom: `2px solid ${C.boardLine}`, paddingBottom: 6 }}>
            <div style={cell(520, 'left')}>BATEO</div>
            {['VB', 'C', 'H', 'CI', 'HR', 'BB'].map((h) => (
              <div key={h} style={cell(80)}>
                {h}
              </div>
            ))}
          </div>
          {batters.length === 0 && <div style={{ display: 'flex', marginTop: 12, color: C.muted }}>Sin turnos anotados</div>}
          {batters.map(({ player, line }, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', height: rowHeight }}>
              <div style={{ ...cell(520, 'left'), overflow: 'hidden' }}>
                <span style={{ color: C.muted, width: 70 }}>#{player?.number ?? ''}</span>
                <span>{(player?.name ?? 'Jugador').slice(0, 26)}</span>
              </div>
              {[line.at_bats, line.runs, line.hits, line.rbi, line.home_runs, line.walks].map((v, j) => (
                <div key={j} style={{ ...cell(80), color: v > 0 && j > 0 ? C.gold : C.text }}>
                  {String(v)}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Pitcheo */}
        {pitchers.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: 16 }}>
            <div style={{ display: 'flex', color: C.muted, fontSize: 22, borderBottom: `2px solid ${C.boardLine}`, paddingBottom: 6 }}>
              <div style={cell(520, 'left')}>PITCHEO</div>
              {['IP', 'H', 'C', 'BB', 'K', ''].map((h, i) => (
                <div key={i} style={cell(80)}>
                  {h}
                </div>
              ))}
            </div>
            {pitchers.map(({ player, line, decision }, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', height: 40 }}>
                <div style={{ ...cell(520, 'left'), overflow: 'hidden' }}>
                  <span style={{ color: C.muted, width: 70 }}>#{player?.number ?? ''}</span>
                  <span>{(player?.name ?? 'Jugador').slice(0, 26)}</span>
                </div>
                {[formatInnings(line.outs), line.hits, line.runs, line.walks, line.strikeouts].map((v, j) => (
                  <div key={j} style={cell(80)}>
                    {String(v)}
                  </div>
                ))}
                <div style={{ ...cell(80), color: decision === 'G' ? C.win : C.loss, fontWeight: 700 }}>{decision}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', marginTop: 18, fontSize: 20, color: C.muted }}>
          VB veces al bat · C carreras · H hits · E errores · CI impulsadas · IP entradas · G/P decisión
        </div>
      </div>
    ),
    { width: WIDTH, height: HEIGHT }
  );
}
