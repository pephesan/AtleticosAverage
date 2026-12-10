// src/app/finanzas/page.tsx
// Metas del equipo: cuánto se necesita juntar y cuánto lleva cada una.
import Link from 'next/link';
import { getPaymentConcepts, getPayments, getPlayers } from '@/lib/supabase-queries';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { IconBadge } from '@/components/IconBadge';
import { GoalProgress } from '@/components/finance/GoalProgress';
import { Mascot } from '@/components/Mascot';
import { daysUntil, formatDate, formatMoney, goalProgress, type Contribution, type Goal, type TeamPlayer } from '@/lib/finance';
import { cn } from '@/lib/utils';
import { CalendarClock, Plus, Target } from 'lucide-react';

export const dynamic = 'force-dynamic';

function dueLabel(dueDate: string | null) {
  if (!dueDate) return null;
  const days = daysUntil(dueDate);
  if (days < 0) return { text: `Venció el ${formatDate(dueDate, { day: 'numeric', month: 'short' })}`, urgent: true };
  if (days === 0) return { text: 'Vence hoy', urgent: true };
  if (days <= 7) return { text: `Faltan ${days} día${days === 1 ? '' : 's'}`, urgent: true };
  return { text: `Para el ${formatDate(dueDate, { day: 'numeric', month: 'long' })}`, urgent: false };
}

export default async function FinanzasPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { ver } = await searchParams;
  const showClosed = ver === 'cerradas';

  const [goals, contributions, players] = (await Promise.all([getPaymentConcepts(), getPayments(), getPlayers()])) as [
    Goal[],
    Contribution[],
    TeamPlayer[],
  ];

  const withProgress = goals.map((goal) => ({ goal, progress: goalProgress(goal, contributions, players) }));
  const active = withProgress.filter((g) => g.goal.status === 'active');
  const closed = withProgress.filter((g) => g.goal.status !== 'active');
  const visible = showClosed ? closed : active;

  const activeRaised = active.reduce((sum, g) => sum + g.progress.raised, 0);
  const activeRemaining = active.reduce((sum, g) => sum + g.progress.remaining, 0);

  return (
    <div className="container mx-auto space-y-8 px-4 py-8">
      {/* Encabezado */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <IconBadge tone="field" size="md">
            <Target />
          </IconBadge>
          <div>
            <h1 className="text-3xl font-black uppercase">Metas del equipo</h1>
            <p className="text-muted-foreground">Cada quien aporta lo que pueda; lo importante es llegar a la meta.</p>
          </div>
        </div>
        <Button asChild size="lg" className="gap-2 font-display uppercase tracking-wider">
          <Link href="/finanzas/nueva-meta">
            <Plus className="h-4 w-4" />
            Nueva meta
          </Link>
        </Button>
      </div>

      {/* Resumen en marcador */}
      <section className="scoreboard-panel grid grid-cols-1 divide-y divide-scoreboard-line overflow-hidden rounded-xl border-4 border-leather shadow-lg sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Juntado', value: formatMoney(activeRaised), note: 'en metas activas' },
          { label: 'Falta', value: formatMoney(activeRemaining), note: 'para cubrir todo' },
          { label: 'Metas activas', value: String(active.length), note: `${closed.length} cerradas` },
        ].map((cell) => (
          <div key={cell.label} className="px-6 py-5">
            <p className="font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">{cell.label}</p>
            <p className="font-scoreboard scoreboard-glow mt-1 text-4xl">{cell.value}</p>
            <p className="text-xs uppercase tracking-widest text-scoreboard-muted">{cell.note}</p>
          </div>
        ))}
      </section>

      {/* Pestañas */}
      <nav className="flex gap-2" aria-label="Filtrar metas">
        {[
          { href: '/finanzas', label: `Activas (${active.length})`, current: !showClosed },
          { href: '/finanzas?ver=cerradas', label: `Cerradas (${closed.length})`, current: showClosed },
        ].map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.current ? 'page' : undefined}
            className={cn(
              'rounded-md border-2 px-4 py-2 font-display text-sm font-semibold uppercase tracking-wider transition-colors',
              tab.current ? 'border-leather bg-leather text-leather-foreground' : 'border-border hover:border-primary'
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {/* Metas */}
      {visible.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Mascot pose={showClosed ? 'sentado' : 'atrapando'} className="mx-auto mb-4 h-32 w-auto" />
            <h2 className="mb-2 text-xl font-bold">{showClosed ? 'No hay metas cerradas' : 'No hay metas activas'}</h2>
            {!showClosed && (
              <>
                <p className="mb-6 text-muted-foreground">Crea una, por ejemplo “Mes de diciembre” por $5,000.</p>
                <Button asChild size="lg" className="gap-2 font-display uppercase tracking-wider">
                  <Link href="/finanzas/nueva-meta">
                    <Plus className="h-4 w-4" />
                    Crear meta
                  </Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {visible.map(({ goal, progress }) => {
            const due = goal.status === 'active' ? dueLabel(goal.due_date) : null;
            const names = progress.contributors.slice(0, 3).map((c) => c.player.name.split(' ')[0]);
            const others = progress.contributors.length - names.length;
            return (
              <Card key={goal.id} className="border-2 shadow-md transition-all hover:border-primary hover:shadow-lg">
                <CardContent className="space-y-4 pt-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/finanzas/meta/${goal.id}`} className="hover:underline">
                        <h2 className="truncate text-2xl font-bold uppercase">{goal.name}</h2>
                      </Link>
                      {goal.description && <p className="text-sm text-muted-foreground">{goal.description}</p>}
                    </div>
                    {due && (
                      <span
                        className={cn(
                          'flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold',
                          due.urgent ? 'bg-clay/15 text-clay' : 'bg-muted text-muted-foreground'
                        )}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        {due.text}
                      </span>
                    )}
                  </div>

                  <GoalProgress raised={progress.raised} goal={goal.total_amount} />

                  <p className="text-sm text-muted-foreground">
                    {progress.contributors.length === 0
                      ? 'Nadie ha aportado todavía.'
                      : `Aportaron: ${names.join(', ')}${others > 0 ? ` y ${others} más` : ''}`}
                  </p>

                  <div className="flex gap-2">
                    <Button variant="outline" asChild className="flex-1">
                      <Link href={`/finanzas/meta/${goal.id}`}>Ver aportaciones</Link>
                    </Button>
                    {goal.status === 'active' && (
                      <Button asChild className="flex-1 font-display uppercase tracking-wider">
                        <Link href={`/finanzas/meta/${goal.id}#aportar`}>Registrar aportación</Link>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
