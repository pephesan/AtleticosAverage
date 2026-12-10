// src/app/finanzas/meta/[id]/page.tsx
// Detalle de una meta: avance, registrar aportación y cuánto puso cada quien.
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPaymentConceptById, getPaymentsByConceptId, getPlayers } from '@/lib/supabase-queries';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { GoalProgress } from '@/components/finance/GoalProgress';
import { Mascot } from '@/components/Mascot';
import { GoalActions } from '@/components/finance/GoalActions';
import { ContributionForm } from '@/components/finance/ContributionForm';
import { ContributionHistory } from '@/components/finance/ContributionHistory';
import { daysUntil, formatDate, formatMoney, goalProgress, type Contribution, type Goal, type TeamPlayer } from '@/lib/finance';
import { ArrowLeft, CalendarClock, PartyPopper } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const goalId = parseInt(id, 10);
  if (isNaN(goalId)) notFound();

  const goal = (await getPaymentConceptById(goalId)) as Goal | null;
  if (!goal) notFound();

  const [contributions, players] = (await Promise.all([getPaymentsByConceptId(goalId), getPlayers()])) as [
    Contribution[],
    TeamPlayer[],
  ];
  const progress = goalProgress(goal, contributions, players);
  const isActive = goal.status === 'active';
  const topTotal = progress.contributors[0]?.total ?? 0;
  const days = goal.due_date ? daysUntil(goal.due_date) : null;

  return (
    <div className="container mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" asChild className="gap-2">
          <Link href="/finanzas">
            <ArrowLeft className="h-4 w-4" />
            Volver a Metas
          </Link>
        </Button>
        <GoalActions goalId={goal.id} goalName={goal.name} status={goal.status} contributionsCount={contributions.length} />
      </div>

      {/* Meta y avance */}
      <Card className="border-2 border-leather shadow-lg">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-3xl uppercase md:text-4xl">{goal.name}</CardTitle>
              {goal.description && <CardDescription className="mt-1 text-base">{goal.description}</CardDescription>}
            </div>
            {!isActive && (
              <span className="rounded-md bg-muted px-3 py-1 font-display text-sm font-semibold uppercase tracking-wider">Cerrada</span>
            )}
          </div>
          {goal.due_date && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarClock className="h-4 w-4" />
              Para el {formatDate(goal.due_date)}
              {isActive && days !== null && days >= 0 && ` · faltan ${days} día${days === 1 ? '' : 's'}`}
              {isActive && days !== null && days < 0 && ' · ya venció'}
            </p>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <GoalProgress raised={progress.raised} goal={goal.total_amount} size="lg" />
          {progress.reached && (
            <div className="flex items-center gap-4 rounded-md bg-win/10 px-4 py-3 text-win">
              <Mascot pose="celebrando" className="h-20 w-auto shrink-0" />
              <p className="font-medium">
                <span className="flex items-center gap-2 font-display text-lg uppercase tracking-wider">
                  <PartyPopper className="h-5 w-5" />
                  ¡Meta cubierta!
                </span>
                Gracias a {progress.contributors.length} jugador{progress.contributors.length === 1 ? '' : 'es'}.
                {isActive && ' Ya puedes cerrarla.'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Registrar aportación */}
      {isActive && (
        <Card id="aportar" className="scroll-mt-24 shadow-md">
          <CardHeader>
            <CardTitle className="text-2xl uppercase">Registrar aportación</CardTitle>
            <CardDescription>Cualquier monto suma. Si alguien aporta varias veces, se van acumulando.</CardDescription>
          </CardHeader>
          <CardContent>
            <ContributionForm goalId={goal.id} players={players} remaining={progress.remaining} />
          </CardContent>
        </Card>
      )}

      {/* Quién ha aportado */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-2xl uppercase">Quién ha aportado</CardTitle>
          <CardDescription>
            {progress.contributors.length} de {players.length} jugadores
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {progress.contributors.length === 0 ? (
            <div className="py-4 text-center text-muted-foreground">
              <Mascot pose="atrapando" className="mx-auto mb-2 h-24 w-auto" />
              Nadie ha aportado todavía. ¡Que alguien abra el marcador!
            </div>
          ) : (
            <ol className="space-y-3">
              {progress.contributors.map((c, i) => {
                const share = goal.total_amount > 0 ? (c.total / goal.total_amount) * 100 : 0;
                return (
                  <li key={c.player.id} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate">
                        <span className="mr-2 font-scoreboard text-muted-foreground">{i + 1}.</span>
                        <span className="font-semibold">
                          #{c.player.number} {c.player.name}
                        </span>
                        {c.count > 1 && <span className="ml-2 text-xs text-muted-foreground">{c.count} aportaciones</span>}
                      </span>
                      <span className="shrink-0 font-scoreboard text-lg">
                        {formatMoney(c.total)}
                        <span className="ml-2 text-xs text-muted-foreground">{share.toFixed(0)}%</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-leather" style={{ width: `${topTotal > 0 ? (c.total / topTotal) * 100 : 0}%` }} />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {progress.notYet.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-muted-foreground">Aún no aportan ({progress.notYet.length})</p>
              <div className="flex flex-wrap gap-1.5">
                {progress.notYet.map((p) => (
                  <span key={p.id} className="rounded-md bg-muted px-2 py-1 text-xs">
                    #{p.number} {p.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Historial */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-2xl uppercase">Historial</CardTitle>
          <CardDescription>Todas las aportaciones, de la más reciente a la más antigua.</CardDescription>
        </CardHeader>
        <CardContent>
          <ContributionHistory contributions={progress.contributions} players={players} />
        </CardContent>
      </Card>
    </div>
  );
}
