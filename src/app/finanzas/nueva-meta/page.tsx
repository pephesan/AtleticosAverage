// src/app/finanzas/nueva-meta/page.tsx
import Link from 'next/link';
import { getPlayers } from '@/lib/supabase-queries';
import { Button } from '@/components/ui/button';
import { GoalForm } from '@/components/finance/GoalForm';
import { ArrowLeft } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function NewGoalPage() {
  const players = await getPlayers();
  return (
    <div className="container mx-auto max-w-2xl space-y-4 px-4 py-8">
      <Button variant="ghost" asChild className="gap-2">
        <Link href="/finanzas">
          <ArrowLeft className="h-4 w-4" />
          Volver a Metas
        </Link>
      </Button>
      <GoalForm playersCount={players.length} />
    </div>
  );
}
