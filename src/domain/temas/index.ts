import { formasDeNota, palabras, RELLENO } from '../texto';

// Sugerir el tema de una palabra o frase nueva sin IA: se busca entre las que ya tienen tema
// ("carro" está en Transporte, así que "Lavo el carro" también va a Transporte) y unas reglas
// sencillas reconocen la gramática de A1.
// shortcut: no entiende el sentido de la frase, solo busca palabras conocidas; si el tema propuesto
// se corrige seguido, pedírselo a la IA en la misma llamada de "Traducir" (explicar).

export type IndiceTemas = {
  // Palabra (o frase completa, ya normalizada) → los temas donde aparece.
  formas: Map<string, string[]>;
  // Solo las de varias palabras que dicen algo ("wake up", no "you are"): se buscan dentro
  // de la frase nueva. Se apartan una vez para no recorrer todo el índice con cada letra.
  expresiones: [string, string[]][];
};

export type Sugerencia = {
  // Temas de vocabulario, del más probable al menos; la pantalla marca solo el primero.
  vocabulario: string[];
  // Temas de gramática que se reconocen en la frase en inglés.
  gramatica: string[];
};

export const TEMAS_GRAMATICA = {
  // Mismo nombre que el tema del mazo, para que las frases nuevas caigan en esa sección.
  toBe: 'Verbo to be y pronombres',
  presenteSimple: 'Presente simple',
  presenteContinuo: 'Presente continuo',
};

// Temas que acompañan más de lo que definen: en "She has two cats" manda "cats" (Animales), no "two".
const TEMAS_GENERALES = new Set([
  'Números',
  'Colores',
  'Días y meses',
  'La hora',
  'Verbos',
  'Adjetivos',
  'Preguntas',
  'Verbo to be y pronombres',
  // "So, I want coffee" es de comida; el "so" solo le da el tono.
  'Comodines para hablar',
]);

export function crearIndice(notas: { en: string; es: string; temas: string[] }[]): IndiceTemas {
  const formas = new Map<string, string[]>();
  for (const nota of notas) {
    for (const forma of formasDeNota(nota.en, nota.es)) {
      const temas = formas.get(forma) ?? [];
      for (const t of nota.temas) if (!temas.includes(t)) temas.push(t);
      formas.set(forma, temas);
    }
  }
  const expresiones = [...formas].filter(([forma]) => {
    const partes = forma.split(' ');
    return partes.length > 1 && !partes.every((x) => RELLENO.has(x));
  });
  return { formas, expresiones };
}

// "cars" → "car", "buses" → "bus", "carros" → "carro".
function buscar(indice: IndiceTemas, palabra: string): string[] | undefined {
  return (
    indice.formas.get(palabra) ??
    (palabra.endsWith('s') ? indice.formas.get(palabra.slice(0, -1)) : undefined) ??
    (palabra.endsWith('es') ? indice.formas.get(palabra.slice(0, -2)) : undefined)
  );
}

function temasDeVocabulario(en: string, es: string, indice: IndiceTemas): string[] {
  // Si la frase entera ya existe, sus temas son la respuesta.
  for (const forma of formasDeNota(en, es)) {
    const exactos = indice.formas.get(forma);
    if (exactos) return exactos;
  }
  // Si no, cuenta cuántas palabras conocidas tiene de cada tema; gana el que más tenga
  // y, si empatan, el de la palabra que aparece primero.
  const votos = new Map<string, number>();
  const votar = (temas: string[], peso: number) => {
    for (const t of temas) {
      votos.set(t, (votos.get(t) ?? 0) + (TEMAS_GENERALES.has(t) ? peso / 2 : peso));
    }
  };
  for (const texto of [en, es]) {
    const lista = palabras(texto);
    const frase = ` ${lista.join(' ')} `;
    for (const p of lista) if (!RELLENO.has(p)) votar(buscar(indice, p) ?? [], 1);
    // Expresiones conocidas dentro de la frase ("wake up" en "I wake up at six") valen doble.
    for (const [forma, temas] of indice.expresiones) {
      if (frase.includes(` ${forma} `)) votar(temas, 2);
    }
  }
  const orden = [...votos.keys()];
  return orden.sort((a, b) => votos.get(b)! - votos.get(a)! || orden.indexOf(a) - orden.indexOf(b));
}

function temasDeGramatica(en: string): string[] {
  const t = ` ${palabras(en).join(' ')} `;
  const temas: string[] = [];
  const continuo = /\b(am|is|are|i'm|you're|he's|she's|it's|we're|they're) \w+ing\b/.test(t);
  if (continuo) temas.push(TEMAS_GRAMATICA.presenteContinuo);
  else if (
    /\b(am|is|are|was|were|isn't|aren't|wasn't|weren't|i'm|you're|he's|she's|it's|we're|they're)\b/.test(
      t,
    )
  ) {
    temas.push(TEMAS_GRAMATICA.toBe);
  }
  // "I take the bus", "She works here", "Do you like it?". El sujeto tiene que empezar la frase
  // (o venir tras "and", "but"…): así "Thank you very much" o "Can you repeat?" no cuentan.
  const noVerbo = "(?!am |are |is |was |were |can |can't |will |won't |did |didn't )";
  const simple =
    /\b(do|does|don't|doesn't)\b/.test(t) ||
    new RegExp(`(^ | and | but | because | when | so )(i|you|we|they) ${noVerbo}[a-z]+ `).test(t) ||
    new RegExp(`(^ | and | but | because | when | so )(he|she|it) ${noVerbo}[a-z]+s `).test(t);
  if (simple && !continuo) temas.push(TEMAS_GRAMATICA.presenteSimple);
  return temas;
}

export function sugerirTemas(en: string, es: string, indice: IndiceTemas): Sugerencia {
  const gramatica = temasDeGramatica(en);
  const vocabulario = temasDeVocabulario(en, es, indice).filter((t) => !gramatica.includes(t));
  return { vocabulario, gramatica };
}
