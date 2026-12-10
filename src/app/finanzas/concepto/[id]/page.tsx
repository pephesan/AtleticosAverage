// src/app/finanzas/concepto/[id]/page.tsx
// Los conceptos ahora son metas: /finanzas/meta/[id]
import { redirect } from 'next/navigation';

export default async function OldConceptRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/finanzas/meta/${id}`);
}
