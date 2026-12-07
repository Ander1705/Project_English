import { revolver } from './azar';
import { formas, palabras } from './texto';

// Pasar de nivel (decisiones 9 y 30): con el 70 % del nivel dominado la app propone una prueba
// corta; con 8 de cada 10 bien se abre el nivel siguiente. Se puede hacer cuando quiera.
export const UMBRAL_PRUEBA = 70;
export const PREGUNTAS = 20;

export const aprobo = (aciertos: number, preguntas: number) =>
  preguntas > 0 && aciertos >= Math.ceil(preguntas * 0.8);

export type NotaPrueba = { id: string; en: string; es: string; tema: string | null };

// Se ve el texto en un idioma y se elige su traducción entre 4.
export type Pregunta = {
  id: string;
  texto: string;
  enIngles: boolean;
  correcta: string;
  opciones: string[];
};

const ingles = (n: NotaPrueba) => palabras(n.en).join(' ');

// Dos palabras se confunden si comparten el inglés o algún significado ("hello" y "hi" son
// "hola"): una no puede ser opción falsa de la otra.
function seConfunden(a: NotaPrueba, b: NotaPrueba): boolean {
  const deA = new Set(formas(a.es));
  return ingles(a) === ingles(b) || formas(b.es).some((f) => deA.has(f));
}

// Las 4 opciones para una palabra: la correcta y 3 falsas. Las falsas salen primero del mismo tema,
// para que no se adivine por descarte. enIngles: la pregunta se ve en inglés (se responde en español).
export function opcionesPara(
  nota: NotaPrueba,
  notas: readonly NotaPrueba[],
  enIngles: boolean,
  azar: () => number = Math.random,
): string[] {
  const respuesta = (n: NotaPrueba) => (enIngles ? n.es : n.en);
  // Se revisan al azar y se para al tener 3: con miles de palabras, revolverlas y compararlas
  // todas trabaría la apertura de la sesión.
  const falsas = new Set<string>();
  const tomar = (lista: readonly NotaPrueba[]) => {
    for (const n of revolver(lista, azar)) {
      if (falsas.size === 3) return;
      if (!seConfunden(n, nota)) falsas.add(respuesta(n));
    }
  };
  tomar(notas.filter((n) => n.tema === nota.tema));
  if (falsas.size < 3) tomar(notas.filter((n) => n.tema !== nota.tema));
  return revolver([respuesta(nota), ...falsas], azar);
}

// Mitad inglés → español y mitad al revés.
export function armarPrueba(
  notas: readonly NotaPrueba[],
  azar: () => number = Math.random,
  cuantas = PREGUNTAS,
): Pregunta[] {
  return revolver(notas, azar)
    .slice(0, cuantas)
    .map((nota, i) => {
      const enIngles = i % 2 === 0;
      return {
        id: nota.id,
        texto: enIngles ? nota.en : nota.es,
        enIngles,
        correcta: enIngles ? nota.es : nota.en,
        opciones: opcionesPara(nota, notas, enIngles, azar),
      };
    });
}
