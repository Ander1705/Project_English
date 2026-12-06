import { esLetra, formasDeNota, palabras, plegar } from './texto';

export type NotaBuscable = { id: string; en: string; es: string; example: string | null };

// significa: la palabra misma ("about" = …). enFrases: entradas que la contienen ("What about you?").
// enEjemplos: ejemplos donde aparece ("We are excited about the trip.").
export type Resultados<T> = { significa: T[]; enFrases: T[]; enEjemplos: T[] };

// La nota ya partida en palabras, para no repetir ese trabajo con cada letra que escribo.
export type Preparada<T> = { nota: T; formas: string[]; frase: string; ejemplo: string };

const LIMITE = 40;
const conEspacios = (texto: string) => ` ${palabras(texto).join(' ')} `;

export function prepararBusqueda<T extends NotaBuscable>(notas: T[]): Preparada<T>[] {
  return notas.map((nota) => ({
    nota,
    formas: formasDeNota(nota.en, nota.es),
    frase: `${conEspacios(nota.en)}|${conEspacios(nota.es)}`,
    ejemplo: nota.example ? conEspacios(nota.example) : '',
  }));
}

// Busca una palabra o frase entera (no pedazos: "car" no encuentra "card").
export function buscarEn<T extends NotaBuscable>(
  preparadas: Preparada<T>[],
  texto: string,
): Resultados<T> {
  const r: Resultados<T> = { significa: [], enFrases: [], enEjemplos: [] };
  const q = palabras(texto).join(' ');
  if (!q) return r;
  const entera = ` ${q} `;
  for (const p of preparadas) {
    if (p.formas.includes(q)) r.significa.push(p.nota);
    else if (p.frase.includes(entera)) r.enFrases.push(p.nota);
    else if (p.ejemplo.includes(entera)) r.enEjemplos.push(p.nota);
  }
  return {
    significa: r.significa.slice(0, LIMITE),
    enFrases: r.enFrases.slice(0, LIMITE),
    enEjemplos: r.enEjemplos.slice(0, LIMITE),
  };
}

export type Trozo = { texto: string; resaltado: boolean };

// Parte el texto en trozos para pintar resaltado donde aparece lo buscado.
export function resaltar(texto: string, buscado: string): Trozo[] {
  const q = palabras(buscado).join(' ');
  const plano = plegar(texto);
  // Algunas letras raras cambian de largo al pasar a minúscula: mejor no resaltar que resaltar mal.
  if (!q || plano.length !== texto.length) return [{ texto, resaltado: false }];
  const trozos: Trozo[] = [];
  let desde = 0;
  for (let i = plano.indexOf(q); i !== -1; i = plano.indexOf(q, i + 1)) {
    if (i < desde || esLetra(plano[i - 1]) || esLetra(plano[i + q.length])) continue;
    if (i > desde) trozos.push({ texto: texto.slice(desde, i), resaltado: false });
    trozos.push({ texto: texto.slice(i, i + q.length), resaltado: true });
    desde = i + q.length;
  }
  if (desde < texto.length) trozos.push({ texto: texto.slice(desde), resaltado: false });
  return trozos;
}
