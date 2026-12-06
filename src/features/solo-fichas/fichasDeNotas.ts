import type { DireccionFichas } from '@/data/ajustes';
import type { NotaFicha } from '@/data/fichas';
import { ESTABILIDAD_DOMINADA } from '@/domain/progreso';
import type { DatosFicha } from '@/ui/CardStack';

export type Direccion = DireccionFichas;

// Ficha para la pila, con el inglés aparte para el botón Escuchar y cuántos días aguanta sin
// repaso la ficha que se muestra (para el orden).
export type FichaSolo = DatosFicha & { en: string; estabilidad: number };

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
      ? { id: `${n.id}:p`, en: n.en, estabilidad: n.estabilidadP, frente: espanol, reverso: ingles }
      : {
          id: `${n.id}:r`,
          en: n.en,
          estabilidad: n.estabilidadR,
          frente: ingles,
          reverso: espanol,
        };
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

// Solo fichas: cada vez en otro orden, pero las que dominas tienden a quedar al final. Es un sorteo
// con peso: una ficha que aguanta 21 días sin repaso (dominada) pesa la cuarta parte que una nueva
// o una que te cuesta, así que le gana el turno a una de esas solo 1 de cada 5 veces.
export function porDominio<T extends { estabilidad: number }>(
  lista: T[],
  azar: () => number = Math.random,
): T[] {
  const peso = (dias: number) => 1 / (1 + (3 * dias) / ESTABILIDAD_DOMINADA);
  return lista
    .map((f) => ({ f, turno: -Math.log(1 - azar()) / peso(f.estabilidad) }))
    .sort((a, b) => a.turno - b.turno)
    .map(({ f }) => f);
}
