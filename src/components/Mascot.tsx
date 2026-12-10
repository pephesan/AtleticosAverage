// src/components/Mascot.tsx
// La mascota del equipo (pelota con gorra) en distintas poses, recortadas de public/images/mascota.png
import Image from 'next/image';
import { cn } from '@/lib/utils';

const POSES = {
  bateando: { width: 352, height: 357, alt: 'Mascota bateando' },
  guino: { width: 331, height: 335, alt: 'Mascota guiñando el ojo' },
  atrapando: { width: 345, height: 266, alt: 'Mascota atrapando la pelota' },
  celebrando: { width: 316, height: 298, alt: 'Mascota celebrando' },
  sentado: { width: 379, height: 271, alt: 'Mascota sentada' },
} as const;

export type MascotPose = keyof typeof POSES;

export function Mascot({
  pose,
  className,
  priority = false,
  decorative = true,
}: {
  pose: MascotPose;
  /** Controla el tamaño con la altura, por ejemplo `h-24 w-auto` */
  className?: string;
  priority?: boolean;
  /** Si es solo adorno, los lectores de pantalla lo ignoran */
  decorative?: boolean;
}) {
  const { width, height, alt } = POSES[pose];
  return (
    <Image
      src={`/images/mascota/${pose}.png`}
      width={width}
      height={height}
      alt={decorative ? '' : alt}
      aria-hidden={decorative || undefined}
      priority={priority}
      className={cn('pointer-events-none select-none drop-shadow-md', className)}
    />
  );
}
