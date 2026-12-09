// src/app/games/[id]/scorecard/page.tsx
import { Suspense } from 'react';
import { ScorecardView } from '@/components/scorecard/ScorecardView';

export const dynamic = 'force-dynamic';

export default async function ScorecardPage({ 
  params 
}: { 
  params: Promise<{ id: string }> 
}) {
  const { id } = await params;

  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Cargando scorecard...</p>
        </div>
      </div>
    }>
      <ScorecardView gameId={id} />
    </Suspense>
  );
}