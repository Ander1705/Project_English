export const MINUTO = 60_000;
export const DIA = 86_400_000;

// Día del calendario en Bogotá ("2026-12-05"). Colombia no cambia la hora en el año: siempre es UTC-5.
export function diaBogota(ms: number): string {
  return new Date(ms - 5 * 60 * MINUTO).toISOString().slice(0, 10);
}
