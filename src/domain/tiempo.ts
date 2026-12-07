export const MINUTO = 60_000;
export const DIA = 86_400_000;
// Colombia no cambia la hora en el año: siempre es UTC-5.
const BOGOTA = 5 * 60 * MINUTO;

// Día del calendario en Bogotá ("2026-12-05").
export function diaBogota(ms: number): string {
  return new Date(ms - BOGOTA).toISOString().slice(0, 10);
}

// La medianoche de Bogotá con la que empezó ese día, en milisegundos UTC.
export function inicioDelDiaBogota(ms: number): number {
  return Math.floor((ms - BOGOTA) / DIA) * DIA + BOGOTA;
}

// Cuántos días de calendario (en Bogotá) faltan: 0 = hoy, 1 = mañana; negativo = ya pasó.
export function diasHasta(ms: number, ahora: number): number {
  return Math.round((inicioDelDiaBogota(ms) - inicioDelDiaBogota(ahora)) / DIA);
}

// La medianoche del día 1 del mes en Bogotá, en milisegundos UTC: el tope de gasto de la IA es por mes.
export function inicioDelMesBogota(ms: number): number {
  const d = new Date(ms - BOGOTA);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) + BOGOTA;
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

// "2026-12-07" → "lunes 7 de diciembre"
export function fechaLarga(dia: string): string {
  const d = new Date(`${dia}T00:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}
