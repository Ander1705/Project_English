import { DIA } from './tiempo';

// Racha, calendario de días estudiados y nivel de dominio. Sin React ni base de datos.
// Los días son de calendario en Bogotá ("2026-12-05"), como los da diaBogota.

const aMs = (dia: string) => Date.parse(`${dia}T00:00:00Z`);
const aDia = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const sumarDias = (dia: string, n: number) => aDia(aMs(dia) + n * DIA);

// Cuándo una palabra cuenta como dominada (decisión 9): llegó a la etapa 4 de la escalera y la
// ficha de producir aguanta 3 semanas sin repaso (estabilidad de FSRS, en días).
export const ETAPA_DOMINADA = 4;
export const ESTABILIDAD_DOMINADA = 21;

// Hacia abajo: 99,6 % todavía no es 100 %.
export const porcentaje = (parte: number, total: number) =>
  total > 0 ? Math.floor((parte / total) * 100) : 0;

export type Racha = { actual: number; mejor: number; hoyEstudiado: boolean };

// Días seguidos estudiando. Si hoy aún no estudio, la racha de ayer sigue viva hasta medianoche.
export function racha(dias: Iterable<string>, hoy: string): Racha {
  const hay = new Set(dias);
  const hoyEstudiado = hay.has(hoy);
  let actual = 0;
  for (let d = hoyEstudiado ? hoy : sumarDias(hoy, -1); hay.has(d); d = sumarDias(d, -1)) {
    actual += 1;
  }
  let mejor = actual;
  for (const d of hay) {
    // Solo se cuenta desde el primer día de cada tramo.
    if (hay.has(sumarDias(d, -1))) continue;
    let largo = 1;
    while (hay.has(sumarDias(d, largo))) largo += 1;
    mejor = Math.max(mejor, largo);
  }
  return { actual, mejor, hoyEstudiado };
}

export type DiaCalendario = { dia: string; repasos: number; futuro: boolean };

// Las últimas semanas como columnas de lunes a domingo; la última es la de hoy.
export function calendario(
  repasos: ReadonlyMap<string, number>,
  hoy: string,
  semanas = 16,
): DiaCalendario[][] {
  // getUTCDay: 0 = domingo. Cuántos días han pasado desde el lunes de esta semana.
  const desdeLunes = (new Date(aMs(hoy)).getUTCDay() + 6) % 7;
  const primero = sumarDias(hoy, -desdeLunes - 7 * (semanas - 1));
  return Array.from({ length: semanas }, (_, s) =>
    Array.from({ length: 7 }, (__, d) => {
      const dia = sumarDias(primero, s * 7 + d);
      return { dia, repasos: repasos.get(dia) ?? 0, futuro: dia > hoy };
    }),
  );
}

// Qué tan oscuro se pinta un día: 0 = no estudié; 4 = una sesión larga (50 repasos o más).
export function nivelDeCalor(repasos: number): 0 | 1 | 2 | 3 | 4 {
  if (repasos <= 0) return 0;
  if (repasos < 15) return 1;
  if (repasos < 30) return 2;
  return repasos < 50 ? 3 : 4;
}
