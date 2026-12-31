// src/components/FlipNumber.tsx
// Número que al cambiar gira como la tablilla de un marcador de estadio.
// Usa la clave del valor para volver a montar el número y repetir la animación.
export function FlipNumber({ value, className }: { value: number | string; className?: string }) {
  return (
    <span className={className} style={{ display: 'inline-block', perspective: '400px' }}>
      <span key={String(value)} className="flip-digit" style={{ display: 'inline-block' }}>
        {value}
      </span>
    </span>
  );
}
