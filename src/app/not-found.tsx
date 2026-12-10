// src/app/not-found.tsx
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Mascot } from '@/components/Mascot';

export default function NotFound() {
  return (
    <div className="container mx-auto flex min-h-[60vh] flex-col items-center justify-center px-4 py-16 text-center">
      <Mascot pose="sentado" priority className="mb-6 h-40 w-auto" />
      <p className="font-scoreboard text-6xl text-primary">404</p>
      <h1 className="mt-2 text-3xl font-black uppercase">¡Foul! Esta página no existe</h1>
      <p className="mt-2 text-muted-foreground">Puede que el link esté mal escrito o que la página ya no exista.</p>
      <Button asChild size="lg" className="mt-6 font-display uppercase tracking-wider">
        <Link href="/">Regresar al inicio</Link>
      </Button>
    </div>
  );
}
