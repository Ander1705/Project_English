import type { Calificacion } from '../srs';
import type { Direccion } from '../session';

// Etapas: 1 Reconocer, 2 Recordar, 3 Escribir, 4 Completar frase, 5 Crear oración.
export const ETAPA_MAXIMA = 5;
export const NOMBRES_ETAPA = [
  'Reconocer',
  'Recordar',
  'Escribir',
  'Completar la frase',
  'Crear una oración',
] as const;
// Para subir hacen falta 2 respuestas buenas seguidas, en días distintos (así no se sube por suerte en una tarde).
const ACIERTOS_PARA_SUBIR = 2;

// Escalón de una palabra, con los mismos nombres de las columnas de la tabla notes.
export type Escalon = { stage: number; stage_streak: number; stage_day: string | null };

// Otra vez: baja un escalón. Difícil: se queda igual. Bien o Fácil: suma a la racha del día.
export function moverEtapa(e: Escalon, calificacion: Calificacion, dia: string): Escalon {
  if (calificacion === 'otraVez') {
    return { stage: Math.max(1, e.stage - 1), stage_streak: 0, stage_day: dia };
  }
  if (calificacion === 'dificil' || e.stage_day === dia || e.stage === ETAPA_MAXIMA) return e;
  const racha = e.stage_streak + 1;
  if (racha < ACIERTOS_PARA_SUBIR) return { ...e, stage_streak: racha, stage_day: dia };
  return { stage: e.stage + 1, stage_streak: 0, stage_day: dia };
}

// Qué ficha de la palabra mueve la escalera: en la etapa 1 la de reconocer (inglés → español);
// desde la 2, la de producir, que es la que cambia de ejercicio. La otra ficha solo se repasa.
export function mueveLaEscalera(direccion: Direccion, etapa: number): boolean {
  return direccion === (etapa === 1 ? 'reconocer' : 'producir');
}
