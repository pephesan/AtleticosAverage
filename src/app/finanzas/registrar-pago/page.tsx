// src/app/finanzas/registrar-pago/page.tsx
// Las aportaciones se registran dentro de cada meta
import { redirect } from 'next/navigation';

export default async function OldRegisterPaymentRedirect({
  searchParams,
}: {
  searchParams: Promise<{ concepto?: string }>;
}) {
  const { concepto } = await searchParams;
  redirect(concepto ? `/finanzas/meta/${concepto}#aportar` : '/finanzas');
}
