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

// "Nice to meet you!" → ["nice", "to", "meet", "you"].
export function palabras(texto: string): string[] {
  return plegar(texto)
    .split(/[^a-zñ']+/)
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
