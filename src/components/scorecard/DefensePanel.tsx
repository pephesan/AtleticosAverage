// src/components/scorecard/DefensePanel.tsx
// Errores de nuestra defensa mientras batea el rival: un botón, se elige
// quién fue y listo. Si alguien acumula varios errores hoy, se sugiere
// cambiarlo por alguien de la banca que juegue esa posición.
'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { queuedDelete, queuedInsert } from '@/lib/offline-queue';
import {
  changeSuggestions,
  errorsByPlayer,
  fieldersAt,
  type ChangeSuggestion,
  type FieldingError,
} from '@/lib/defense';
import type { LineupEntry, ScorePlayer, Substitution } from '@/lib/scorecard';
import type { AttendanceEntry } from '@/lib/auto-lineup';
import type { PositionedPlayer } from '@/lib/positions';
import { cn } from '@/lib/utils';
import { AlertTriangle, ArrowRightLeft, ShieldAlert, X } from 'lucide-react';
import { Chip } from './controls';

export function DefensePanel({
  gameId,
  inning,
  lineup,
  substitutions,
  roster,
  attendance,
  errors,
  onChange,
  onSuggestChange,
}: {
  gameId: number;
  /** Inning del rival que se está anotando */
  inning: number;
  lineup: LineupEntry[];
  substitutions: Substitution[];
  roster: (ScorePlayer & PositionedPlayer)[];
  attendance: AttendanceEntry[];
  errors: FieldingError[];
  onChange: (errors: FieldingError[]) => void;
  /** Abrir el cambio de jugador con la sugerencia ya elegida */
  onSuggestChange: (s: { battingOrder: number; inning: number; playerInId?: number }) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Jugador → errores que llevaba cuando se decidió dejarlo en el campo
  const [dismissed, setDismissed] = useState<Map<number, number>>(new Map());

  const fielders = fieldersAt(lineup, substitutions, inning);
  // Sin lineup todavía: cualquiera del roster puede ser el que se equivocó
  const options =
    fielders.length > 0
      ? fielders.map((f) => ({ player: f.player, position: f.player.position as string | null }))
      : roster.map((p) => ({ player: p, position: null }));
  const counts = errorsByPlayer(errors);
  const suggestions = changeSuggestions({ fielders, errors, roster, attendance, dismissed });
  const playerName = (id: number) => roster.find((p) => p.id === id)?.name ?? 'Jugador';
  const lastError = [...errors].sort((a, b) => a.id - b.id).at(-1);

  const record = async (player: ScorePlayer, position: string | null) => {
    setSaving(true);
    setMessage(null);
    try {
      const saved = (await queuedInsert('fielding_errors', { game_id: gameId, player_id: player.id, inning, position })) as FieldingError;
      onChange([...errors, saved]);
      setChoosing(false);
      const total = (counts.get(player.id) ?? 0) + 1;
      setMessage({ type: 'success', text: `Error de ${player.name}${position ? ` (${position})` : ''}: lleva ${total} hoy` });
    } catch (e) {
      console.error('Error guardando el error de defensa:', e);
      const detail = (e as { message?: string })?.message;
      setMessage({ type: 'error', text: `No se pudo guardar${detail ? `: ${detail}` : ''}. Intenta de nuevo.` });
    } finally {
      setSaving(false);
    }
  };

  const undo = async () => {
    if (!lastError) return;
    setSaving(true);
    setMessage(null);
    try {
      await queuedDelete('fielding_errors', lastError.id);
      onChange(errors.filter((e) => e.id !== lastError.id));
      setMessage({ type: 'success', text: `Se borró el error de ${playerName(lastError.player_id)}` });
    } catch (e) {
      console.error('Error deshaciendo el error de defensa:', e);
      setMessage({ type: 'error', text: 'No se pudo deshacer. Intenta de nuevo.' });
    } finally {
      setSaving(false);
    }
  };

  const keep = (s: ChangeSuggestion) => setDismissed((prev) => new Map(prev).set(s.fielder.player.id, s.errors));

  return (
    <Card className="border-2 shadow-lg">
      <CardContent className="space-y-4 pt-5">
        {/* Sugerencias de cambio */}
        {suggestions.map((s) => (
          <div key={s.fielder.player.id} role="alert" className="space-y-3 rounded-lg border-2 border-clay bg-clay/10 p-4">
            <p className="flex items-start gap-2 text-base font-semibold">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-clay" />
              <span>
                #{s.fielder.player.number} {s.fielder.player.name} lleva {s.errors} errores hoy en {s.fielder.player.position}.
                {s.replacement ? ' ¿Lo cambiamos?' : ' No hay nadie en la banca para cambiarlo.'}
              </span>
            </p>
            {s.replacement && (
              <p className="text-sm">
                Sugerencia: <strong>#{s.replacement.number} {s.replacement.name}</strong>
                {s.fit === 'principal' && `, juega ${s.fielder.player.position}`}
                {s.fit === 'secundaria' && `, también juega ${s.fielder.player.position}`}
                {s.fit === 'otra' && `. Nadie en la banca juega ${s.fielder.player.position}; es quien sigue disponible`}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {s.replacement && (
                <Button
                  className="gap-2"
                  onClick={() =>
                    onSuggestChange({ battingOrder: s.fielder.battingOrder, inning, playerInId: s.replacement?.id })
                  }
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  Hacer el cambio
                </Button>
              )}
              <Button variant="outline" onClick={() => keep(s)}>
                Dejarlo en el campo
              </Button>
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">¿Alguien de nosotros cometió un error?</p>
            <p className="text-sm text-muted-foreground">
              Se le cae la bola, tira mal... El bateador o un corredor se embasa o avanza por el error.
            </p>
          </div>
          <Button
            variant={choosing ? 'secondary' : 'outline'}
            className="min-h-12 gap-2 border-2 border-clay/60 text-base font-bold uppercase hover:border-clay hover:bg-clay/10"
            onClick={() => setChoosing((open) => !open)}
            aria-expanded={choosing}
            disabled={saving}
          >
            <ShieldAlert className="h-5 w-5" />
            Error
          </Button>
        </div>

        {choosing && (
          <div className="space-y-2 rounded-lg border-2 border-dashed p-3">
            <p className="text-sm font-medium">¿Quién fue? (inning {inning})</p>
            <div className="flex flex-wrap gap-1.5">
              {options.map(({ player, position }) => (
                <Chip key={player.id} onClick={() => record(player, position)} disabled={saving}>
                  {position && <span className="mr-1 font-bold">{position}</span>}#{player.number} {player.name}
                  {(counts.get(player.id) ?? 0) > 0 && (
                    <span className="ml-1 text-xs opacity-70">{counts.get(player.id)} E</span>
                  )}
                </Chip>
              ))}
            </div>
          </div>
        )}

        <div role="status" aria-live="polite">
          {message && (
            <div
              className={cn(
                'flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3',
                message.type === 'success' ? 'bg-muted' : 'bg-loss/10 text-loss'
              )}
            >
              <span className="text-base font-semibold">{message.text}</span>
              {message.type === 'success' && lastError && (
                <Button variant="outline" size="sm" className="gap-1.5" onClick={undo} disabled={saving}>
                  <X className="h-4 w-4" />
                  Me equivoqué, borrar
                </Button>
              )}
            </div>
          )}
        </div>

        {errors.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Errores hoy:{' '}
            {[...counts].map(([id, n], i) => (
              <span key={id}>
                {i > 0 && ' · '}
                {playerName(id)} {n}
              </span>
            ))}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
