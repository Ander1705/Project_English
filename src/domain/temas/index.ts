// Sugerir el tema de una palabra o frase nueva sin IA: se busca entre las que ya tienen tema
// ("carro" está en Transporte, así que "Lavo el carro" también va a Transporte) y unas reglas
// sencillas reconocen la gramática de A1.
// shortcut: no entiende el sentido de la frase (eso lo hará la IA en la Fase 3); solo busca palabras conocidas.

// Palabra (o frase completa, ya normalizada) → los temas donde aparece.
export type IndiceTemas = Map<string, string[]>;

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

// Palabras que salen en casi cualquier frase: no dicen de qué tema es.
const RELLENO = new Set(
  (
    'i you he she it we they me him us them my your his her its our their this that these those ' +
    'a an the and or but to of in on at by for from with is am are was were be do does not no ' +
    "what where who when why how which i'm you're he's she's it's we're they're isn't aren't " +
    'yo tu el ella nosotros ellos ellas mi mis tus su sus un una unos unas la las lo los al del de ' +
    'en y o a con por para que es son esta estan soy estoy eres estas estamos somos me te se le ' +
    'les no muy'
  ).split(' '),
);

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
]);

// Minúsculas, sin tildes (mucha gente escribe "cancion") y con un solo tipo de apóstrofo.
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .replace(/[áà]/g, 'a')
    .replace(/[éè]/g, 'e')
    .replace(/[íì]/g, 'i')
    .replace(/[óò]/g, 'o')
    .replace(/[úùü]/g, 'u')
    .replace(/[’‘]/g, "'")
    .trim();
}

function palabras(texto: string): string[] {
  return normalizar(texto)
    .split(/[^a-zñ']+/)
    .map((p) => p.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

// "bañarse, ducharse" o "buenas noches (al llegar)": cada forma por separado y sin el paréntesis.
function formas(texto: string): string[] {
  return texto
    .replace(/\([^)]*\)/g, '')
    .split(',')
    .map((f) => palabras(f).join(' '))
    .filter(Boolean);
}

export function crearIndice(notas: { en: string; es: string; temas: string[] }[]): IndiceTemas {
  const indice: IndiceTemas = new Map();
  for (const nota of notas) {
    for (const forma of [...formas(nota.en), ...formas(nota.es)]) {
      const temas = indice.get(forma) ?? [];
      for (const t of nota.temas) if (!temas.includes(t)) temas.push(t);
      indice.set(forma, temas);
    }
  }
  return indice;
}

// "cars" → "car", "buses" → "bus", "carros" → "carro".
function buscar(indice: IndiceTemas, palabra: string): string[] | undefined {
  return (
    indice.get(palabra) ??
    (palabra.endsWith('s') ? indice.get(palabra.slice(0, -1)) : undefined) ??
    (palabra.endsWith('es') ? indice.get(palabra.slice(0, -2)) : undefined)
  );
}

function temasDeVocabulario(en: string, es: string, indice: IndiceTemas): string[] {
  // Si la frase entera ya existe, sus temas son la respuesta.
  for (const forma of [...formas(en), ...formas(es)]) {
    const exactos = indice.get(forma);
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
    // shortcut: recorre todo el índice en cada sugerencia; con miles de notas, indexar solo las de varias palabras.
    for (const [forma, temas] of indice) {
      const partes = forma.split(' ');
      if (
        partes.length > 1 &&
        !partes.every((x) => RELLENO.has(x)) &&
        frase.includes(` ${forma} `)
      ) {
        votar(temas, 2);
      }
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
