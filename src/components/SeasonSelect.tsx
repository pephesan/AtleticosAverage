// src/components/SeasonSelect.tsx
// Elegir la temporada que se ve: cada año con juegos, o todas juntas.
import Link from 'next/link';
import { ALL_SEASONS } from '@/lib/season-data';
import { cn } from '@/lib/utils';

export function SeasonSelect({ seasons, season, basePath }: { seasons: string[]; season: string; basePath: string }) {
  const options = [...seasons, ...(seasons.length > 1 ? [ALL_SEASONS] : [])];
  return (
    <nav aria-label="Temporada" className="flex flex-wrap gap-1.5">
      {options.map((value) => (
        <Link
          key={value}
          href={`${basePath}?temporada=${value}`}
          aria-current={value === season ? 'page' : undefined}
          className={cn(
            'rounded-md border-2 px-3 py-1.5 font-display text-sm font-semibold uppercase tracking-wider transition-colors',
            value === season
              ? 'border-leather bg-leather text-leather-foreground'
              : 'border-border bg-card hover:border-primary hover:text-primary'
          )}
        >
          {value === ALL_SEASONS ? 'Todas' : value}
        </Link>
      ))}
    </nav>
  );
}
