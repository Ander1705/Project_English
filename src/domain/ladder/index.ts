import type { Direccion } from '../session';
import type { Calificacion } from '../srs';
import { plegar, RELLENO, ubicar } from '../texto';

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

// "Completar la frase": lo que va antes del hueco, lo que hay que escribir y lo que va después.
// traduccion: la frase en español, si la trajo la IA; se muestra después de responder.
export type Hueco = { antes: string; respuesta: string; despues: string; traduccion?: string };

export type Ejercicio =
  | { tipo: 'reconocer' } // inglés → español, se voltea la ficha
  | { tipo: 'recordar' } // español → inglés, se voltea la ficha
  | { tipo: 'escribir' } // español → escribir el inglés
  | { tipo: 'completar'; hueco: Hueco }
  | { tipo: 'crear' }; // escribir una oración propia con la palabra

// Tapa la palabra dentro de una frase ("She ___ in a bank." para "work"). null si no aparece.
export function huecoEnFrase(en: string, frase: string): Hueco | null {
  const lugar = ubicar(en, frase);
  if (!lugar) return null;
  return {
    antes: frase.slice(0, lugar.inicio),
    respuesta: frase.slice(lugar.inicio, lugar.fin),
    despues: frase.slice(lugar.fin),
  };
}

// Tapa la palabra en su ejemplo. Si no hay ejemplo que sirva y es una frase, tapa su palabra más
// larga ("Nice to ___ you."). Una palabra sola sin ejemplo: null.
export function armarHueco(en: string, ejemplo: string | null): Hueco | null {
  const enEjemplo = ejemplo ? huecoEnFrase(en, ejemplo) : null;
  if (enEjemplo) return enEjemplo;
  const todas = [...en.matchAll(/[A-Za-zÀ-ÿ']+/g)];
  if (todas.length < 2) return null;
  // Mejor tapar una palabra con contenido ("old" en "How old are you?") que una de relleno.
  const conContenido = todas.filter((m) => !RELLENO.has(plegar(m[0])));
  const candidatas = conContenido.length > 0 ? conContenido : todas;
  const larga = candidatas.reduce((a, b) => (b[0].length > a[0].length ? b : a));
  const inicio = larga.index ?? 0;
  return {
    antes: en.slice(0, inicio),
    respuesta: larga[0],
    despues: en.slice(inicio + larga[0].length),
  };
}

// El ejercicio de una ficha: la de reconocer siempre se voltea; la de producir sube por la escalera.
export function ejercicioDe(f: {
  direction: Direccion;
  stage: number;
  en: string;
  example: string | null;
}): Ejercicio {
  if (f.direction === 'reconocer') return { tipo: 'reconocer' };
  if (f.stage <= 2) return { tipo: 'recordar' };
  if (f.stage === 3) return { tipo: 'escribir' };
  if (f.stage === 4) {
    const hueco = armarHueco(f.en, f.example);
    return hueco ? { tipo: 'completar', hueco } : { tipo: 'escribir' };
  }
  return { tipo: 'crear' };
}
