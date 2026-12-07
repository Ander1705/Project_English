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

// Mitad inglés → español y mitad al revés. Las opciones falsas salen primero del mismo tema, para
// que no se adivine por descarte.
export function armarPrueba(
  notas: readonly NotaPrueba[],
  azar: () => number = Math.random,
  cuantas = PREGUNTAS,
): Pregunta[] {
  return revolver(notas, azar)
    .slice(0, cuantas)
    .map((nota, i) => {
      const enIngles = i % 2 === 0;
      const respuesta = (n: NotaPrueba) => (enIngles ? n.es : n.en);
      const otras = notas.filter((n) => !seConfunden(n, nota));
      const candidatas = [
        ...revolver(
          otras.filter((n) => n.tema === nota.tema),
          azar,
        ),
        ...revolver(
          otras.filter((n) => n.tema !== nota.tema),
          azar,
        ),
      ];
      const falsas = [...new Set(candidatas.map(respuesta))].slice(0, 3);
      return {
        id: nota.id,
        texto: enIngles ? nota.en : nota.es,
        enIngles,
        correcta: respuesta(nota),
        opciones: revolver([respuesta(nota), ...falsas], azar),
      };
    });
}
