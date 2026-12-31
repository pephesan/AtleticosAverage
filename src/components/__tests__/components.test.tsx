// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PlayerTradingCard } from '../PlayerTradingCard';
import { LiveFeed } from '../scorecard/LiveFeed';
import { FlipNumber } from '../FlipNumber';
import { CountUp } from '../CountUp';
import type { AtBat, ScorePlayer } from '@/lib/scorecard';
import type { PitchingEvent } from '@/lib/pitching';

beforeAll(() => {
  // jsdom no trae estas APIs del navegador
  window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
  window.IntersectionObserver = class {
    constructor(private cb: IntersectionObserverCallback) {}
    observe() {
      this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const stats = { avg: '.333', ops: '.950', games: 4, atBats: 12, hits: 4, homeRuns: 1, rbi: 5, runs: 3, stolenBases: 2, walks: 1 };

describe('barajita del jugador', () => {
  it('se voltea al tocarla y regresa', () => {
    render(<PlayerTradingCard name="Jose Sandoval" number={33} position="3B" secondary={['SS']} seasonLabel="Temporada 2027" stats={stats} mvp={2} allStar />);
    const card = screen.getByRole('button', { name: /voltear la tarjeta/i });
    expect(card.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(card);
    expect(card.getAttribute('aria-pressed')).toBe('true');
    expect(card.getAttribute('data-flipped')).toBe('true');
    fireEvent.click(card);
    expect(card.getAttribute('aria-pressed')).toBe('false');
  });

  it('muestra sus datos', () => {
    render(<PlayerTradingCard name="Jose Sandoval" number={33} position="3B" secondary={[]} seasonLabel="Todas las temporadas" stats={stats} mvp={2} allStar={false} />);
    expect(screen.getAllByText('.333').length).toBeGreaterThan(0);
    expect(screen.getByText('Todas')).toBeTruthy();
    expect(screen.queryByText(/All-Star/)).toBeNull();
  });

  it('jugador sin turnos no truena', () => {
    render(<PlayerTradingCard name="Nuevo" number={0} position="P" secondary={[]} seasonLabel="Temporada 2027" stats={null} mvp={0} allStar={false} />);
    expect(screen.getByText(/aún no tiene turnos/i)).toBeTruthy();
  });
});

describe('avisos de jugadas en vivo', () => {
  const players = [{ id: 1, name: 'Jose Sandoval', number: 33 }] as ScorePlayer[];
  const ab = (id: number, result: string, rbis = 0) =>
    ({ id, game_id: 1, player_id: 1, inning: 1, batting_order: id, result_type: result, rbis, runs_scored: 0 }) as unknown as AtBat;
  const k = { id: 1, game_id: 1, player_id: 1, inning: 1, event: 'K' } as PitchingEvent;

  it('al abrir no avisa lo que ya había; después sí avisa lo nuevo', () => {
    const { rerender } = render(<LiveFeed atBats={[ab(1, '1B')]} pitching={[]} players={players} opponent="Noroeste" enabled />);
    expect(screen.queryByRole('status')).toBeNull();
    rerender(<LiveFeed atBats={[ab(1, '1B'), ab(2, 'HR', 2)]} pitching={[k]} players={players} opponent="Noroeste" enabled />);
    expect(screen.getByText('#33 Jose — Jonrón, impulsa 2')).toBeTruthy();
    expect(screen.getByText('#33 Jose poncha a Noroeste')).toBeTruthy();
    expect(screen.queryByText(/Sencillo/)).toBeNull();
  });

  it('el anotador no ve avisos', () => {
    const { rerender } = render(<LiveFeed atBats={[]} pitching={[]} players={players} opponent="X" enabled={false} />);
    rerender(<LiveFeed atBats={[ab(1, 'HR')]} pitching={[]} players={players} opponent="X" enabled={false} />);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('cuando una jugada sin señal se sube y cambia de id, no se repite el aviso', () => {
    const { rerender } = render(<LiveFeed atBats={[]} pitching={[]} players={players} opponent="X" enabled />);
    rerender(<LiveFeed atBats={[ab(1_000_000_000_001, '2B')]} pitching={[]} players={players} opponent="X" enabled />);
    expect(screen.getAllByText(/Doble/)).toHaveLength(1);
    rerender(<LiveFeed atBats={[{ ...ab(1_000_000_000_001, '2B'), id: 77 }]} pitching={[]} players={players} opponent="X" enabled />);
    expect(screen.getAllByText(/Doble/)).toHaveLength(1);
  });

  it('se van solos y como máximo hay 3 a la vez', () => {
    vi.useFakeTimers();
    const { rerender } = render(<LiveFeed atBats={[]} pitching={[]} players={players} opponent="X" enabled />);
    const many = [1, 2, 3, 4, 5].map((i) => ab(i, 'K'));
    rerender(<LiveFeed atBats={many} pitching={[]} players={players} opponent="X" enabled />);
    expect(screen.getAllByText(/Ponche/)).toHaveLength(3);
    for (let i = 0; i < 40; i++) act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('números animados', () => {
  it('el marcador muestra el valor y vuelve a girar cuando cambia', () => {
    const { rerender, container } = render(<FlipNumber value={3} />);
    const before = container.querySelector('.flip-digit');
    expect(before?.textContent).toBe('3');
    rerender(<FlipNumber value={4} />);
    const after = container.querySelector('.flip-digit');
    expect(after?.textContent).toBe('4');
    expect(after).not.toBe(before); // nuevo elemento = nueva animación
  });

  it('al contar llega exactamente al valor y conserva el formato', async () => {
    render(<CountUp value=".312" />);
    await vi.waitFor(() => expect(screen.getAllByText('.312')).toHaveLength(2), { timeout: 2000 });
  });

  it('textos sin números se muestran igual', () => {
    render(<CountUp value="-" />);
    expect(screen.getAllByText('-').length).toBeGreaterThan(0);
  });

  it('con "reducir movimiento" no anima', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    render(<CountUp value="5-2" />);
    expect(screen.getAllByText('5-2')).toHaveLength(2);
  });
});
