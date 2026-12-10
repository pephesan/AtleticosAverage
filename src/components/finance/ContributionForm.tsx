// src/components/finance/ContributionForm.tsx
// Registrar una aportación de cualquier monto a una meta.
'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { addPayment } from '@/lib/supabase-queries';
import { PAYMENT_METHODS, QUICK_AMOUNTS, formatMoney, todayISO, type TeamPlayer } from '@/lib/finance';
import { useAuth } from '@/hooks/useAuth';
import { Chip } from '@/components/scorecard/controls';
import { CheckCircle2, Search, X } from 'lucide-react';
import { LoginRequired } from './LoginRequired';

export function ContributionForm({
  goalId,
  players,
  remaining,
}: {
  goalId: number;
  players: TeamPlayer[];
  remaining: number;
}) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [playerId, setPlayerId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<string>('efectivo');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const sorted = useMemo(() => [...players].sort((a, b) => a.number - b.number), [players]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((p) => p.name.toLowerCase().includes(q) || String(p.number) === q.replace('#', ''));
  }, [sorted, query]);

  const player = players.find((p) => p.id === playerId);
  const value = parseFloat(amount);
  const valid = !!player && !isNaN(value) && value > 0;

  if (isLoading) return null;
  if (!isAuthenticated) return <LoginRequired action="registrar aportaciones" compact />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || !player) return;
    setSaving(true);
    setMessage(null);
    try {
      await addPayment({
        player_id: player.id,
        concept_id: goalId,
        amount_paid: value,
        payment_date: date,
        payment_method: method,
        notes: notes.trim() || undefined,
      });
      setMessage({ type: 'success', text: `${player.name} aportó ${formatMoney(value)}` });
      // Listo para la siguiente aportación
      setPlayerId(null);
      setQuery('');
      setAmount('');
      setNotes('');
      router.refresh();
    } catch (err) {
      console.error('Error registrando aportación:', err);
      const detail = (err as { message?: string })?.message;
      setMessage({ type: 'error', text: `No se pudo guardar${detail ? `: ${detail}` : ''}.` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      {/* 1. Quién */}
      <div className="space-y-2">
        <p className="font-display text-sm font-semibold uppercase tracking-wider">¿Quién aporta?</p>
        {player ? (
          <div className="flex items-center gap-2">
            <span className="rounded-md border-2 border-leather bg-leather px-3 py-2 font-semibold text-leather-foreground">
              #{player.number} {player.name}
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => setPlayerId(null)} className="gap-1">
              <X className="h-4 w-4" />
              Cambiar
            </Button>
          </div>
        ) : (
          <>
            {players.length > 8 && (
              <div className="relative max-w-xs">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar nombre o número"
                  className="pl-9"
                  aria-label="Buscar jugador"
                />
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {filtered.map((p) => (
                <Chip key={p.id} onClick={() => setPlayerId(p.id)}>
                  #{p.number} {p.name}
                </Chip>
              ))}
              {filtered.length === 0 && <p className="text-sm text-muted-foreground">Nadie coincide con “{query}”.</p>}
            </div>
          </>
        )}
      </div>

      {/* 2. Cuánto */}
      <div className="space-y-2">
        <label htmlFor="contribution-amount" className="font-display text-sm font-semibold uppercase tracking-wider">
          ¿Cuánto?
        </label>
        <div className="relative max-w-xs">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 font-scoreboard text-xl text-muted-foreground">$</span>
          <Input
            id="contribution-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
            placeholder="0"
            className="h-12 pl-8 font-scoreboard text-2xl"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_AMOUNTS.map((v) => (
            <Chip key={v} selected={value === v} onClick={() => setAmount(String(v))}>
              {formatMoney(v)}
            </Chip>
          ))}
          {remaining > 0 && (
            <Chip selected={value === remaining} onClick={() => setAmount(String(remaining))} className="border-clay/60">
              Lo que falta: {formatMoney(remaining)}
            </Chip>
          )}
        </div>
      </div>

      {/* 3. Cómo y cuándo */}
      <div className="flex flex-wrap gap-x-8 gap-y-4">
        <div className="space-y-2">
          <p className="font-display text-sm font-semibold uppercase tracking-wider">¿Cómo pagó?</p>
          <div className="flex flex-wrap gap-1.5">
            {PAYMENT_METHODS.map((m) => (
              <Chip key={m.value} selected={method === m.value} onClick={() => setMethod(m.value)}>
                {m.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <label htmlFor="contribution-date" className="font-display text-sm font-semibold uppercase tracking-wider">
            Fecha
          </label>
          <Input id="contribution-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="contribution-notes" className="font-display text-sm font-semibold uppercase tracking-wider">
          Nota <span className="font-sans text-xs normal-case tracking-normal text-muted-foreground">(opcional)</span>
        </label>
        <Input id="contribution-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej. pagó también por su hermano" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="status" aria-live="polite" className="text-sm">
          {message && (
            <span className={`flex items-center gap-1.5 font-medium ${message.type === 'success' ? 'text-win' : 'text-loss'}`}>
              {message.type === 'success' && <CheckCircle2 className="h-4 w-4" />}
              {message.text}
            </span>
          )}
        </div>
        <Button type="submit" size="lg" disabled={!valid || saving} className="font-display uppercase tracking-wider">
          {saving
            ? 'Guardando...'
            : valid
              ? `Registrar ${formatMoney(value)}`
              : 'Elige jugador y monto'}
        </Button>
      </div>
    </form>
  );
}
