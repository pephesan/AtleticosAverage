// src/app/finanzas/meta/[id]/editar/page.tsx
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPaymentConceptById, getPlayers } from '@/lib/supabase-queries';
import { Button } from '@/components/ui/button';
import { GoalForm } from '@/components/finance/GoalForm';
import type { Goal } from '@/lib/finance';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function EditGoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const goalId = parseInt(id, 10);
  if (isNaN(goalId)) notFound();

  const [goal, players] = await Promise.all([getPaymentConceptById(goalId), getPlayers()]);
  if (!goal) notFound();

  return (
    <div className="container mx-auto max-w-2xl space-y-4 px-4 py-8">
      <Button variant="ghost" asChild className="gap-2">
        <Link href={`/finanzas/meta/${goalId}`}>
          <ArrowLeft className="h-4 w-4" />
          Volver a la meta
        </Link>
      </Button>
      <GoalForm goal={goal as Goal} playersCount={players.length} />
    </div>
  );
}
