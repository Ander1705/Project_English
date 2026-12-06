import type { NotaFicha } from '@/data/fichas';
import type { DatosFicha } from '@/ui/CardStack';

export type Direccion = 'enEs' | 'esEn' | 'mezclado';

// Ficha para la pila, con el inglés aparte para el botón Escuchar.
export type FichaSolo = DatosFicha & { en: string };

// Convierte las palabras en fichas según la dirección. La id es la de la ficha en la base:
// <nota>:r si se ve el inglés primero (reconocer), <nota>:p si se ve el español (producir).
// En "mezclado" cada palabra se sortea una vez, al armar la lista.
export function fichasDeNotas(
  notas: NotaFicha[],
  direccion: Direccion,
  azar: () => number = Math.random,
): FichaSolo[] {
  return notas.map((n) => {
    const ingles = { idioma: 'Inglés', texto: n.en, ejemplo: n.example ?? undefined };
    const espanol = { idioma: 'Español', texto: n.es };
    const producir = direccion === 'esEn' || (direccion === 'mezclado' && azar() < 0.5);
    return producir
      ? { id: `${n.id}:p`, en: n.en, frente: espanol, reverso: ingles }
      : { id: `${n.id}:r`, en: n.en, frente: ingles, reverso: espanol };
  });
}

// Revuelto: las mismas fichas en otro orden (barajadas como cartas, todas con la misma probabilidad).
export function revolver<T>(lista: T[], azar: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}
