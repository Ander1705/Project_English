import type { Calificacion } from './srs';
import { formas, palabras, ubicar } from './texto';

// bien: igual. casi: un error de dedo. mal: otra cosa.
export type Revision = 'bien' | 'casi' | 'mal';

// "I'm" y "I am" cuentan igual: lo que se practica es la palabra, no la contracción.
const CONTRACCIONES: Record<string, string> = {
  "i'm": 'i am',
  "you're": 'you are',
  "we're": 'we are',
  "they're": 'they are',
  "isn't": 'is not',
  "aren't": 'are not',
  "don't": 'do not',
  "doesn't": 'does not',
  "can't": 'can not',
  cannot: 'can not',
  "won't": 'will not',
};

const comparable = (texto: string) =>
  palabras(texto)
    .map((p) => CONTRACCIONES[p] ?? p)
    .join(' ');

// Cuántas letras hay que cambiar, poner o quitar para pasar de a a b.
function distancia(a: string, b: string): number {
  let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const nueva = [i];
    for (let j = 1; j <= b.length; j += 1) {
      nueva[j] = Math.min(
        fila[j]! + 1,
        nueva[j - 1]! + 1,
        fila[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    fila = nueva;
  }
  return fila[b.length]!;
}

// Sin importar mayúsculas, tildes ni signos. Si la respuesta tiene varias formas
// ("bañarse, ducharse"), sirve cualquiera.
export function revisarRespuesta(escrita: string, correcta: string): Revision {
  const e = comparable(escrita);
  if (!e) return 'mal';
  let mejor: Revision = 'mal';
  for (const forma of formas(correcta).map(comparable)) {
    if (e === forma) return 'bien';
    // Un error de dedo por cada 6 letras, como máximo 2.
    if (distancia(e, forma) <= Math.min(2, Math.max(1, Math.floor(forma.length / 6)))) {
      mejor = 'casi';
    }
  }
  return mejor;
}

export const CALIFICACION_SUGERIDA: Record<Revision, Calificacion> = {
  bien: 'bien',
  casi: 'dificil',
  mal: 'otraVez',
};

// Para "crear una oración": que la oración use la palabra (también "works" para "work").
export function usaLaPalabra(oracion: string, en: string): boolean {
  return ubicar(en, oracion) !== null;
}
