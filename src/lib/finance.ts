// src/lib/finance.ts
// Metas del equipo: se guardan en `payment_concepts` (total_amount = meta) y las
// aportaciones en `payments`. Lo que importa es cubrir el total, no una cuota fija.

export interface Goal {
  id: number;
  name: string;
  description: string | null;
  total_amount: number;
  amount_per_player: number;
  type: string;
  status: 'active' | 'completed' | string;
  due_date: string | null;
  created_at: string;
}

export interface Contribution {
  id: number;
  player_id: number;
  concept_id: number;
  amount_paid: number;
  payment_date: string;
  payment_method: string;
  notes: string | null;
}

export interface TeamPlayer {
  id: number;
  name: string;
  number: number;
}

export interface ContributorTotal {
  player: TeamPlayer;
  total: number;
  count: number;
}

export const PAYMENT_METHODS = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'transferencia', label: 'Transferencia' },
  { value: 'otro', label: 'Otro' },
] as const;

export const QUICK_AMOUNTS = [50, 100, 200, 500, 1000];

export function formatMoney(amount: number) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

/** Fecha guardada como YYYY-MM-DD, sin desfase de zona horaria */
export function formatDate(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) {
  return new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('es-MX', options);
}

export function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/** Días que faltan para la fecha límite (negativo si ya pasó) */
export function daysUntil(date: string) {
  const due = new Date(`${date.slice(0, 10)}T00:00:00`).getTime();
  const today = new Date(`${todayISO()}T00:00:00`).getTime();
  return Math.round((due - today) / 86_400_000);
}

/** Aportación sugerida para que la meta se cubra si todos ponen lo mismo */
export function suggestedShare(goalAmount: number, players: number) {
  if (players <= 0) return goalAmount;
  return Math.ceil(goalAmount / players);
}

export function goalProgress(goal: Goal, contributions: Contribution[], players: TeamPlayer[]) {
  const own = contributions.filter((c) => c.concept_id === goal.id);
  const raised = own.reduce((sum, c) => sum + Number(c.amount_paid), 0);
  const remaining = Math.max(0, goal.total_amount - raised);
  const surplus = Math.max(0, raised - goal.total_amount);
  const percent = goal.total_amount > 0 ? (raised / goal.total_amount) * 100 : 0;

  const byPlayer = new Map<number, ContributorTotal>();
  for (const c of own) {
    const player = players.find((p) => p.id === c.player_id) ?? { id: c.player_id, name: 'Jugador eliminado', number: 0 };
    const current = byPlayer.get(c.player_id) ?? { player, total: 0, count: 0 };
    current.total += Number(c.amount_paid);
    current.count += 1;
    byPlayer.set(c.player_id, current);
  }
  const contributors = [...byPlayer.values()].sort((a, b) => b.total - a.total);
  const notYet = players
    .filter((p) => !byPlayer.has(p.id))
    .sort((a, b) => a.number - b.number);

  return {
    raised,
    remaining,
    surplus,
    percent,
    reached: raised >= goal.total_amount && goal.total_amount > 0,
    contributions: [...own].sort((a, b) => b.payment_date.localeCompare(a.payment_date) || b.id - a.id),
    contributors,
    notYet,
  };
}
