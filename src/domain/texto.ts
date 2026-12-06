// Herramientas para comparar texto escrito a mano: sin mayúsculas, sin tildes
// (mucha gente escribe "cancion") y con un solo tipo de apóstrofo.

// Mismo largo que el original, letra por letra: sirve para ubicar dónde resaltar.
export function plegar(texto: string): string {
  return texto
    .toLowerCase()
    .replace(/[áà]/g, 'a')
    .replace(/[éè]/g, 'e')
    .replace(/[íì]/g, 'i')
    .replace(/[óò]/g, 'o')
    .replace(/[úùü]/g, 'u')
    .replace(/[’‘]/g, "'");
}

// "Nice to meet you!" → ["nice", "to", "meet", "you"]. Los números se quedan: "60% off" no es "50% off".
export function palabras(texto: string): string[] {
  return plegar(texto)
    .split(/[^a-z0-9ñ']+/)
    .map((p) => p.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

// "bañarse, ducharse" o "buenas noches (al llegar)": cada forma por separado y sin el paréntesis.
export function formas(texto: string): string[] {
  return texto
    .replace(/\([^)]*\)/g, '')
    .split(',')
    .map((f) => palabras(f).join(' '))
    .filter(Boolean);
}

// Las formas con que se reconoce una nota. El inglés va entero: en "Can you repeat that, please?"
// la coma es parte de la frase, no separa dos respuestas. El español sí puede traer varias.
export function formasDeNota(en: string, es: string): string[] {
  return [palabras(en).join(' '), ...formas(es)].filter(Boolean);
}

// Una letra de palabra (para saber dónde empieza y termina una palabra dentro de un texto plegado).
export function esLetra(c: string | undefined): boolean {
  return c !== undefined && /[a-zñ0-9']/.test(c);
}

// Dónde está la palabra o frase dentro del texto, como palabra entera al comienzo
// (puede seguir con una terminación: "work" encuentra "works"). Posiciones del texto original.
export function ubicar(buscado: string, texto: string): { inicio: number; fin: number } | null {
  const q = palabras(buscado).join(' ');
  const plano = plegar(texto);
  if (!q || plano.length !== texto.length) return null;
  for (let i = plano.indexOf(q); i !== -1; i = plano.indexOf(q, i + 1)) {
    if (esLetra(plano[i - 1])) continue;
    let fin = i + q.length;
    while (fin < plano.length && /[a-zñ]/.test(plano[fin]!)) fin += 1;
    return { inicio: i, fin };
  }
  return null;
}

// Palabras que salen en casi cualquier frase: no dicen de qué tema es.
export const RELLENO = new Set(
  (
    'i you he she it we they me him us them my your his her its our their this that these those ' +
    'a an the and or but to of in on at by for from with is am are was were be do does not no ' +
    "what where who when why how which i'm you're he's she's it's we're they're isn't aren't " +
    'yo tu el ella nosotros ellos ellas mi mis tus su sus un una unos unas la las lo los al del de ' +
    'en y o a con por para que es son esta estan soy estoy eres estas estamos somos me te se le ' +
    'les no muy'
  ).split(' '),
);
