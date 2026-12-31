// src/app/template.tsx
// Cada cambio de página entra con un desvanecido corto en lugar de saltar.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
