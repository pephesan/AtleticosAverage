// src/components/admin/RosterManager.tsx
'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { EditPlayerDialog } from '@/components/admin/EditPlayerDialog';
import { DeletePlayerDialog } from '@/components/admin/DeletePlayerDialog';
import { addPlayers, deletePlayers, getPlayerDependencies, type NewPlayer, type PlayerDependency } from '@/lib/supabase-queries';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import type { PlayerDB, PlayerStatsDB } from '@/types';
import { AlertTriangle, CheckCircle2, ClipboardList, Plus, Search, Trash2, UserPlus, Users, X } from 'lucide-react';

const POSITIONS = [
  { value: 'P', label: 'Pitcher' },
  { value: 'C', label: 'Catcher' },
  { value: '1B', label: 'Primera Base' },
  { value: '2B', label: 'Segunda Base' },
  { value: '3B', label: 'Tercera Base' },
  { value: 'SS', label: 'Shortstop' },
  { value: 'LF', label: 'Left Field' },
  { value: 'CF', label: 'Center Field' },
  { value: 'RF', label: 'Right Field' },
  { value: 'DH', label: 'Designated Hitter' },
] as const;

const POSITION_VALUES: string[] = POSITIONS.map((p) => p.value);

type ParsedLine =
  | { ok: true; line: string; player: NewPlayer }
  | { ok: false; line: string; error: string };

// "10 Juan Pérez SS", "#10, Juan Pérez, SS" o "10<tab>Juan Pérez<tab>ss"
function parseLine(raw: string, takenNumbers: Map<number, string>, seen: Set<number>): ParsedLine {
  const line = raw.trim();
  const normalized = line.replace(/[,;\t|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const match = normalized.match(/^#?(\d{1,2})\s+(.+?)\s+(\S+)$/);
  if (!match) {
    return { ok: false, line, error: 'Formato: número nombre posición' };
  }
  const number = parseInt(match[1], 10);
  const name = match[2].trim();
  const position = match[3].toUpperCase();

  if (!POSITION_VALUES.includes(position)) {
    return { ok: false, line, error: `Posición "${match[3]}" no válida` };
  }
  if (takenNumbers.has(number)) {
    return { ok: false, line, error: `El #${number} ya es de ${takenNumbers.get(number)}` };
  }
  if (seen.has(number)) {
    return { ok: false, line, error: `El #${number} está repetido en la lista` };
  }
  seen.add(number);
  return { ok: true, line, player: { number, name, position } };
}

const formatAvg = (avg: number) => avg.toFixed(3).replace(/^0/, '');

export function RosterManager({ players, stats }: { players: PlayerDB[]; stats: PlayerStatsDB[] }) {
  const router = useRouter();
  // Borrar con historial solo para administradores con sesión iniciada
  const { isAuthenticated } = useAuth();
  const numberInputRef = useRef<HTMLInputElement>(null);

  // Alta rápida
  const [number, setNumber] = useState('');
  const [name, setName] = useState('');
  const [position, setPosition] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Alta múltiple
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  // Lista y selección
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [checkingDeps, setCheckingDeps] = useState(false);
  // Borrón y cuenta nueva: borrar también el historial (requiere escribir BORRAR)
  const [wipeHistory, setWipeHistory] = useState(false);
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const [dependencies, setDependencies] = useState<Map<number, PlayerDependency[]>>(new Map());

  const takenNumbers = useMemo(() => new Map(players.map((p) => [p.number, p.name])), [players]);
  const statsByPlayer = useMemo(() => new Map(stats.map((s) => [s.player_id, s])), [stats]);

  const numberOwner = number !== '' ? takenNumbers.get(parseInt(number, 10)) : undefined;
  const canAdd = number !== '' && name.trim() !== '' && position !== '' && !numberOwner && !saving;

  const parsedLines = useMemo(() => {
    const seen = new Set<number>();
    return bulkText
      .split('\n')
      .filter((line) => line.trim() !== '')
      .map((line) => parseLine(line, takenNumbers, seen));
  }, [bulkText, takenNumbers]);
  const validBulk = parsedLines.filter((l): l is Extract<ParsedLine, { ok: true }> => l.ok);

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...players].sort((a, b) => a.number - b.number);
    if (!q) return sorted;
    return sorted.filter(
      (p) => p.name.toLowerCase().includes(q) || String(p.number) === q.replace('#', '') || p.position.toLowerCase() === q
    );
  }, [players, query]);

  const selectedPlayers = players.filter((p) => selected.has(p.id));
  const wipeConfirmed = isAuthenticated && wipeHistory && wipeConfirmText.trim().toUpperCase() === 'BORRAR';
  const deletableCount = wipeConfirmed
    ? selectedPlayers.length
    : selectedPlayers.filter((p) => !dependencies.has(p.id)).length;
  const allVisibleSelected = filteredPlayers.length > 0 && filteredPlayers.every((p) => selected.has(p.id));

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd) return;
    setSaving(true);
    setMessage(null);
    try {
      const newPlayer = { number: parseInt(number, 10), name: name.trim(), position };
      await addPlayers([newPlayer]);
      setMessage({ type: 'success', text: `#${newPlayer.number} ${newPlayer.name} agregado` });
      setNumber('');
      setName('');
      setPosition('');
      router.refresh();
      numberInputRef.current?.focus();
    } catch (error) {
      console.error('Error agregando jugador:', error);
      setMessage({ type: 'error', text: 'No se pudo agregar el jugador. Intenta de nuevo.' });
    } finally {
      setSaving(false);
    }
  };

  const handleBulkAdd = async () => {
    if (validBulk.length === 0) return;
    setSaving(true);
    setMessage(null);
    try {
      await addPlayers(validBulk.map((l) => l.player));
      setMessage({ type: 'success', text: `${validBulk.length} jugadores agregados` });
      // Deja en el cuadro solo las líneas con error, para corregirlas
      setBulkText(parsedLines.filter((l) => !l.ok).map((l) => l.line).join('\n'));
      router.refresh();
    } catch (error) {
      console.error('Error agregando jugadores:', error);
      setMessage({ type: 'error', text: 'No se pudieron agregar los jugadores. Intenta de nuevo.' });
    } finally {
      setSaving(false);
    }
  };

  const toggleSelected = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) filteredPlayers.forEach((p) => next.delete(p.id));
      else filteredPlayers.forEach((p) => next.add(p.id));
      return next;
    });
  };

  const openDeleteConfirm = async () => {
    setConfirmOpen(true);
    setCheckingDeps(true);
    setDependencies(new Map());
    setWipeHistory(false);
    setWipeConfirmText('');
    try {
      setDependencies(await getPlayerDependencies([...selected]));
    } catch (error) {
      console.error('Error revisando historial de jugadores:', error);
    } finally {
      setCheckingDeps(false);
    }
  };

  const handleBulkDelete = async () => {
    setDeleting(true);
    setMessage(null);
    try {
      const { deleted, blocked } = await deletePlayers([...selected], { includeHistory: wipeConfirmed });
      if (blocked.size === 0) {
        setMessage({
          type: 'success',
          text: wipeConfirmed
            ? `${deleted.length} jugadores eliminados junto con todo su historial`
            : `${deleted.length} jugadores eliminados`,
        });
      } else {
        const names = players.filter((p) => blocked.has(p.id)).map((p) => p.name).join(', ');
        setMessage({
          type: deleted.length > 0 ? 'success' : 'error',
          text: `${deleted.length} eliminados. No se eliminaron por tener historial: ${names}.`,
        });
      }
      // Deja seleccionados solo los que no se pudieron borrar
      setSelected(new Set(blocked.keys()));
      setConfirmOpen(false);
      router.refresh();
    } catch (error) {
      console.error('Error eliminando jugadores:', error);
      const detail = error instanceof Error ? error.message : (error as { message?: string })?.message;
      setMessage({ type: 'error', text: `No se pudieron eliminar los jugadores${detail ? `: ${detail}` : '.'}` });
      setConfirmOpen(false);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Alta rápida */}
      <Card className="border-2 border-primary/40 shadow-md">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-field text-field-foreground ring-4 ring-chalk">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-xl uppercase">Agregar jugador</CardTitle>
                <CardDescription>Llena los 3 datos y presiona Enter. El formulario queda listo para el siguiente.</CardDescription>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={() => setBulkOpen((open) => !open)}
              aria-expanded={bulkOpen}
            >
              {bulkOpen ? <X className="h-4 w-4" /> : <ClipboardList className="h-4 w-4" />}
              {bulkOpen ? 'Cerrar lista' : 'Agregar varios'}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleQuickAdd} className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="sm:w-28">
                <label htmlFor="quick-number" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Número
                </label>
                <Input
                  id="quick-number"
                  ref={numberInputRef}
                  inputMode="numeric"
                  placeholder="10"
                  value={number}
                  onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  aria-invalid={!!numberOwner}
                  className="font-scoreboard text-lg"
                />
              </div>
              <div className="flex-1">
                <label htmlFor="quick-name" className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Nombre
                </label>
                <Input
                  id="quick-name"
                  placeholder="Juan Pérez"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-lg"
                />
              </div>
            </div>
            {numberOwner && (
              <p className="text-sm text-loss">El #{number} ya lo usa {numberOwner}.</p>
            )}

            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">Posición</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Posición">
                {POSITIONS.map((pos) => (
                  <button
                    key={pos.value}
                    type="button"
                    role="radio"
                    aria-checked={position === pos.value}
                    title={pos.label}
                    onClick={() => setPosition(pos.value)}
                    className={cn(
                      'h-10 min-w-12 rounded-md border-2 px-3 font-display text-sm font-semibold tracking-wide transition-colors',
                      position === pos.value
                        ? 'border-leather bg-leather text-leather-foreground'
                        : 'border-border bg-card hover:border-primary hover:text-primary'
                    )}
                  >
                    {pos.value}
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" disabled={!canAdd} className="w-full gap-2 sm:w-auto">
              <Plus className="h-4 w-4" />
              {saving ? 'Guardando...' : 'Agregar'}
            </Button>
          </form>

          {/* Alta múltiple */}
          {bulkOpen && (
            <div className="space-y-3 rounded-lg border-2 border-dashed border-border p-4">
              <div>
                <label htmlFor="bulk-players" className="font-display text-sm font-semibold uppercase tracking-wider">
                  Pega la lista de jugadores
                </label>
                <p className="text-sm text-muted-foreground">
                  Un jugador por línea: <span className="font-scoreboard">número nombre posición</span>. Puedes copiarla de
                  WhatsApp o de una hoja de cálculo.
                </p>
              </div>
              <Textarea
                id="bulk-players"
                rows={6}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'10 Juan Pérez SS\n23 Luis Gómez P\n7 Carlos Ruiz CF'}
                className="font-scoreboard"
              />

              {parsedLines.length > 0 && (
                <ul className="divide-y divide-border rounded-md border text-sm">
                  {parsedLines.map((l, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 px-3 py-2">
                      {l.ok ? (
                        <>
                          <span className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-win" />
                            <span className="font-scoreboard">#{l.player.number}</span>
                            <span>{l.player.name}</span>
                          </span>
                          <Badge variant="secondary">{l.player.position}</Badge>
                        </>
                      ) : (
                        <>
                          <span className="flex min-w-0 items-center gap-2">
                            <X className="h-4 w-4 shrink-0 text-loss" />
                            <span className="truncate text-muted-foreground">{l.line}</span>
                          </span>
                          <span className="shrink-0 text-loss">{l.error}</span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              <Button type="button" onClick={handleBulkAdd} disabled={validBulk.length === 0 || saving} className="gap-2">
                <Plus className="h-4 w-4" />
                {saving
                  ? 'Guardando...'
                  : `Agregar ${validBulk.length} ${validBulk.length === 1 ? 'jugador' : 'jugadores'}`}
              </Button>
            </div>
          )}

          {message && (
            <p
              role="status"
              className={cn(
                'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium',
                message.type === 'success' ? 'bg-win/10 text-win' : 'bg-loss/10 text-loss'
              )}
            >
              {message.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
              {message.text}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Roster con selección */}
      <Card className="shadow-md">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-2xl uppercase">Roster</CardTitle>
              <CardDescription>{players.length} jugadores registrados</CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar nombre, # o posición"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
                aria-label="Buscar jugador"
              />
            </div>
          </div>

          {/* Barra de selección */}
          {players.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-muted px-3 py-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox checked={allVisibleSelected} onCheckedChange={toggleAllVisible} aria-label="Seleccionar todos" />
                {selected.size > 0 ? `${selected.size} seleccionados` : 'Seleccionar todos'}
              </label>
              {selected.size > 0 && (
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                    Quitar selección
                  </Button>
                  <Button type="button" variant="destructive" size="sm" className="gap-2" onClick={openDeleteConfirm}>
                    <Trash2 className="h-4 w-4" />
                    Eliminar {selected.size}
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent>
          {players.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
              <p className="text-lg text-muted-foreground">Aún no hay jugadores. Agrega el primero arriba.</p>
            </div>
          ) : filteredPlayers.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Ningún jugador coincide con “{query}”.</p>
          ) : (
            <ul className="divide-y divide-border">
              {filteredPlayers.map((player) => {
                const playerStats = statsByPlayer.get(player.id);
                const isSelected = selected.has(player.id);
                return (
                  <li
                    key={player.id}
                    className={cn(
                      'flex items-center gap-3 px-2 py-3 transition-colors',
                      isSelected && 'bg-loss/5'
                    )}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelected(player.id)}
                      aria-label={`Seleccionar a ${player.name}`}
                    />
                    <div className="home-plate flex h-12 w-11 shrink-0 items-start justify-center bg-leather pt-1.5 font-scoreboard text-lg text-leather-foreground">
                      {player.number}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{player.name}</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        <Badge variant="secondary">{player.position}</Badge>
                        {playerStats && playerStats.at_bats > 0 && (
                          <span className="hidden font-scoreboard text-xs text-muted-foreground sm:inline">
                            {formatAvg(playerStats.batting_average)} AVG · {playerStats.home_runs} HR · {playerStats.rbi} RBI
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <EditPlayerDialog player={player} />
                      <DeletePlayerDialog player={player} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Confirmación de borrado múltiple */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar {selected.size} jugadores?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminarán permanentemente junto con sus estadísticas. Esta acción no se puede deshacer.
              {dependencies.size > 0 &&
                !wipeConfirmed &&
                (isAuthenticated
                  ? ' Los marcados con historial de juegos o pagos no se eliminarán, para no perder esos registros.'
                  : ' Los marcados con historial de juegos o pagos no se eliminarán; solo un administrador puede borrarlos.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <ul className="max-h-48 overflow-y-auto rounded-md border text-sm">
            {selectedPlayers.map((p) => {
              const deps = dependencies.get(p.id);
              return (
                <li key={p.id} className="flex items-center gap-2 border-b px-3 py-1.5 last:border-b-0">
                  <span className="w-8 shrink-0 font-scoreboard text-muted-foreground">#{p.number}</span>
                  <span className={cn('flex-1', deps && !wipeConfirmed && 'text-muted-foreground line-through')}>
                    {p.name}
                  </span>
                  {deps && (
                    <span className="flex items-center gap-1 text-xs text-clay" title={`Tiene ${deps.join(', ')}`}>
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Tiene {deps.join(', ')}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Borrón y cuenta nueva */}
          {dependencies.size > 0 && isAuthenticated && (
            <div className={cn('space-y-3 rounded-md border-2 p-3', wipeHistory ? 'border-loss bg-loss/5' : 'border-dashed')}>
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <Checkbox
                  checked={wipeHistory}
                  onCheckedChange={(checked) => {
                    setWipeHistory(checked === true);
                    setWipeConfirmText('');
                  }}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-semibold">Borrar también su historial</span>
                  <span className="block text-muted-foreground">
                    Se eliminarán sus turnos al bat, alineaciones, sustituciones y pagos. Los juegos y conceptos de pago se
                    conservan, pero sin los datos de estos jugadores.
                  </span>
                </span>
              </label>
              {wipeHistory && (
                <div>
                  <label htmlFor="wipe-confirm" className="mb-1 block text-sm font-medium text-loss">
                    Escribe BORRAR para confirmar
                  </label>
                  <Input
                    id="wipe-confirm"
                    value={wipeConfirmText}
                    onChange={(e) => setWipeConfirmText(e.target.value)}
                    placeholder="BORRAR"
                    autoComplete="off"
                    className="font-scoreboard uppercase"
                  />
                </div>
              )}
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleBulkDelete();
              }}
              disabled={deleting || checkingDeps || deletableCount === 0}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {checkingDeps
                ? 'Revisando historial...'
                : deleting
                  ? 'Eliminando...'
                  : deletableCount === 0
                    ? wipeHistory
                      ? 'Escribe BORRAR'
                      : 'Ninguno se puede eliminar'
                    : wipeConfirmed
                      ? `Borrar ${deletableCount} con historial`
                      : `Sí, eliminar ${deletableCount}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
