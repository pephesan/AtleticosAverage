// src/components/finance/LoginRequired.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconBadge } from '@/components/IconBadge';

/** Aviso para acciones de dinero que requieren iniciar sesión */
export function LoginRequired({ action, compact = false }: { action: string; compact?: boolean }) {
  const pathname = usePathname();
  const loginHref = `/login?from=${encodeURIComponent(pathname)}`;

  if (compact) {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-dashed p-4 text-sm text-muted-foreground">
        <Lock className="h-4 w-4" />
        Para {action} necesitas iniciar sesión.
        <Link href={loginHref} className="font-semibold text-primary underline">
          Iniciar sesión
        </Link>
      </p>
    );
  }

  return (
    <div className="rounded-xl border-2 border-dashed p-10 text-center">
      <div className="mb-4 flex justify-center">
        <IconBadge tone="clay" size="lg">
          <Lock />
        </IconBadge>
      </div>
      <p className="mb-4 text-lg font-semibold">Para {action} necesitas iniciar sesión.</p>
      <Button asChild className="font-display uppercase tracking-wider">
        <Link href={loginHref}>Iniciar sesión</Link>
      </Button>
    </div>
  );
}
