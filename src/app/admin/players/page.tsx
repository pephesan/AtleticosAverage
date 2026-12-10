// src/app/admin/players/page.tsx
// La gestión de jugadores ahora es pública: /players/manage
import { redirect } from 'next/navigation';

export default function AdminPlayersRedirect() {
  redirect('/players/manage');
}
