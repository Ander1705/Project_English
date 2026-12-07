import { DIA, MINUTO, inicioDelDiaBogota } from './tiempo';

// La hora del recordatorio se guarda como "HH:MM" (hora de Bogotá); "" = apagado.
export const HORA_RECORDATORIO = '19:00';

export const esHora = (texto: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(texto);

const dos = (n: number) => String(n).padStart(2, '0');
export const aHora = (horas: number, minutos: number) => `${dos(horas)}:${dos(minutos)}`;

export const partesDeHora = (hora: string) =>
  [Number(hora.slice(0, 2)), Number(hora.slice(3))] as const;

// "19:30" → "7:30 p. m.", como se dice en Colombia.
export function formatoHora(hora: string): string {
  const [h, m] = partesDeHora(hora);
  return `${h % 12 || 12}:${dos(m)} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

// Cuándo suena el recordatorio los próximos días. Si hoy ya estudié (o ya pasó la hora), empieza
// mañana: por eso son avisos sueltos y no uno diario repetido, que no se puede saltar un día.
// Si no abro la app en 30 días, dejan de sonar.
export function proximosAvisos(
  hora: string,
  ahora: number,
  hoyEstudiado: boolean,
  dias = 30,
): number[] {
  const [h, m] = partesDeHora(hora);
  const hoy = inicioDelDiaBogota(ahora) + (h * 60 + m) * MINUTO;
  const desde = hoyEstudiado || hoy <= ahora ? 1 : 0;
  return Array.from({ length: dias }, (_, i) => hoy + (desde + i) * DIA);
}
