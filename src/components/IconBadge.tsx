// src/components/IconBadge.tsx
// Ícono redondo con aro de cal, el mismo estilo del dashboard.
import { cn } from '@/lib/utils';

const TONES = {
  leather: 'bg-leather text-leather-foreground',
  field: 'bg-field text-field-foreground',
  clay: 'bg-clay text-clay-foreground',
  gold: 'bg-gold text-gold-foreground',
  primary: 'bg-primary text-primary-foreground',
  win: 'bg-win text-win-foreground',
  loss: 'bg-loss text-loss-foreground',
} as const;

const SIZES = {
  sm: 'h-10 w-10 ring-[3px] [&_svg]:h-5 [&_svg]:w-5',
  md: 'h-12 w-12 ring-4 [&_svg]:h-6 [&_svg]:w-6',
  lg: 'h-14 w-14 ring-4 [&_svg]:h-7 [&_svg]:w-7',
  xl: 'h-20 w-20 ring-4 [&_svg]:h-10 [&_svg]:w-10',
} as const;

export type IconBadgeTone = keyof typeof TONES;

export function IconBadge({
  tone = 'leather',
  size = 'md',
  className,
  children,
}: {
  tone?: IconBadgeTone;
  size?: keyof typeof SIZES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full shadow ring-chalk',
        TONES[tone],
        SIZES[size],
        className
      )}
      aria-hidden="true"
    >
      {children}
    </div>
  );
}
