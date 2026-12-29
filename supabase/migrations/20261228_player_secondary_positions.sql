-- Posiciones secundarias de los jugadores: otras posiciones que también pueden
-- jugar, para completar la defensa del lineup cuando falta alguna posición.
alter table public.players
  add column if not exists secondary_positions text[] not null default '{}';
