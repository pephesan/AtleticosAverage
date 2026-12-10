// src/app/finanzas/editar-concepto/[id]/page.tsx
import { redirect } from 'next/navigation';

export default async function OldEditConceptRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/finanzas/meta/${id}/editar`);
}
