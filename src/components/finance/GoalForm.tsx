// src/components/finance/GoalForm.tsx
// Crear o editar una meta: nombre, cuánto se necesita y para cuándo.
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { addPaymentConcept, updatePaymentConcept } from '@/lib/supabase-queries';
import { formatMoney, suggestedShare, type Goal } from '@/lib/finance';
import { useAuth } from '@/hooks/useAuth';
import { Chip } from '@/components/scorecard/controls';
import { LoginRequired } from './LoginRequired';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function nameSuggestions() {
  const now = new Date();
  const thisMonth = MONTHS[now.getMonth()];
  const nextMonth = MONTHS[(now.getMonth() + 1) % 12];
  return [`Mes de ${thisMonth}`, `Mes de ${nextMonth}`, 'Arbitraje', 'Uniformes', 'Inscripción al torneo', 'Material (bolas, bates)'];
}

export function GoalForm({ goal, playersCount }: { goal?: Goal; playersCount: number }) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [name, setName] = useState(goal?.name ?? '');
  const [amount, setAmount] = useState(goal ? String(goal.total_amount) : '');
  const [dueDate, setDueDate] = useState(goal?.due_date?.slice(0, 10) ?? '');
  const [description, setDescription] = useState(goal?.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = parseFloat(amount);
  const valid = name.trim() !== '' && !isNaN(total) && total > 0;
  const share = valid ? suggestedShare(total, playersCount) : 0;

  if (isLoading) return null;
  if (!isAuthenticated) return <LoginRequired action={goal ? 'editar metas' : 'crear metas'} />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      const fields = {
        name: name.trim(),
        description: description.trim() || null,
        total_amount: total,
        // Se guarda la aportación sugerida solo como referencia
        amount_per_player: share,
        due_date: dueDate || null,
      };
      if (goal) {
        await updatePaymentConcept(goal.id, fields);
        router.push(`/finanzas/meta/${goal.id}`);
      } else {
        const created = await addPaymentConcept({
          ...fields,
          description: fields.description ?? undefined,
          due_date: fields.due_date ?? undefined,
          type: 'other',
        });
        router.push(`/finanzas/meta/${created.id}`);
      }
      router.refresh();
    } catch (err) {
      console.error('Error guardando meta:', err);
      const detail = (err as { message?: string })?.message;
      setError(`No se pudo guardar la meta${detail ? `: ${detail}` : ''}.`);
      setSaving(false);
    }
  };

  return (
    <Card className="shadow-md">
      <CardHeader>
        <CardTitle className="text-2xl uppercase">{goal ? 'Editar meta' : 'Nueva meta'}</CardTitle>
        <CardDescription>
          Pon cuánto necesita juntar el equipo. Cada quien aporta lo que pueda; lo importante es llegar a la meta.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="goal-name" className="font-display text-sm font-semibold uppercase tracking-wider">
              ¿Para qué es?
            </label>
            <Input
              id="goal-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mes de diciembre"
              className="text-lg"
              required
            />
            {!goal && (
              <div className="flex flex-wrap gap-1.5">
                {nameSuggestions().map((s) => (
                  <Chip key={s} selected={name === s} onClick={() => setName(s)}>
                    {s}
                  </Chip>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="goal-amount" className="font-display text-sm font-semibold uppercase tracking-wider">
              ¿Cuánto se necesita?
            </label>
            <div className="relative max-w-xs">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-scoreboard text-xl text-muted-foreground">$</span>
              <Input
                id="goal-amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                placeholder="5000"
                className="h-12 pl-8 font-scoreboard text-2xl"
                required
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[1000, 2000, 3000, 5000, 10000].map((v) => (
                <Chip key={v} selected={total === v} onClick={() => setAmount(String(v))}>
                  {formatMoney(v)}
                </Chip>
              ))}
            </div>
            {valid && playersCount > 0 && (
              <p className="text-sm text-muted-foreground">
                Como referencia: si los {playersCount} jugadores ponen lo mismo, serían{' '}
                <strong className="text-foreground">{formatMoney(share)}</strong> cada uno.
              </p>
            )}
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="goal-date" className="font-display text-sm font-semibold uppercase tracking-wider">
                ¿Para cuándo? <span className="font-sans text-xs normal-case tracking-normal text-muted-foreground">(opcional)</span>
              </label>
              <Input id="goal-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="goal-description" className="font-display text-sm font-semibold uppercase tracking-wider">
              Nota <span className="font-sans text-xs normal-case tracking-normal text-muted-foreground">(opcional)</span>
            </label>
            <Textarea
              id="goal-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. renta del campo y arbitraje de los 4 juegos de diciembre"
              rows={2}
            />
          </div>

          {error && <p className="text-sm text-loss">{error}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href={goal ? `/finanzas/meta/${goal.id}` : '/finanzas'}>Cancelar</Link>
            </Button>
            <Button type="submit" size="lg" disabled={!valid || saving} className="font-display uppercase tracking-wider">
              {saving ? 'Guardando...' : goal ? 'Guardar cambios' : 'Crear meta'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
