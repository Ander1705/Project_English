import { DIA, MINUTO, inicioDelDiaBogota } from '../tiempo';

export type Direccion = 'reconocer' | 'producir';
export type Origen = 'base' | 'cuaderno' | 'ia';

// Lo que hace falta de cada ficha para armar la sesión (columnas de cards y notes).
export type Candidata = {
  id: string;
  note_id: string;
  direction: Direccion;
  origin: Origen;
  stage: number;
  state: number;
  due: number;
  stability: number;
  last_review: number | null;
  // Orden de llegada de la palabra: las primeras del mazo y las más viejas del cuaderno salen antes.
  orden: number;
};

export type AjustesSesion = { nuevasPorDia: number; maxRepasos: number };
// 60 repasos son unos 10 minutos; con las nuevas, la sesión queda en 10 a 15.
export const AJUSTES_SESION: AjustesSesion = { nuevasPorDia: 8, maxRepasos: 60 };

export type HechasHoy = { nuevas: number; repasos: number };

// atrasadas: repasos que tocaban pero no cupieron hoy; esperan a los días siguientes.
export type Sesion<T extends Candidata = Candidata> = { fichas: T[]; atrasadas: number };

// Arma la sesión del día: primero los repasos (los que estoy más cerca de olvidar),
// luego las palabras nuevas (las de clase antes que las del mazo base).
export function armarSesion<T extends Candidata>(
  candidatas: T[],
  ajustes: AjustesSesion,
  hechas: HechasHoy,
  ahora: number,
): Sesion<T> {
  const vistas = new Set<string>();
  const manana = inicioDelDiaBogota(ahora) + DIA;
  // Un repaso que vence hoy sale hoy, sea a la hora que sea: si no, estudiar a las 7 de la noche
  // lo que vence a las 8 lo correría un día entero. Las que estoy aprendiendo sí van por minutos.
  const vence = (c: T) => (c.state === 2 ? c.due < manana : c.due <= ahora);

  const vencidas = candidatas
    .filter((c) => c.state !== 0 && vence(c))
    .sort((a, b) => riesgo(b, ahora) - riesgo(a, ahora));
  // Cuando una palabra llega a Recordar, su ficha español → inglés entra como repaso, no como nueva.
  const promovidas = candidatas
    .filter((c) => c.state === 0 && c.direction === 'producir' && c.stage >= 2)
    .sort((a, b) => a.orden - b.orden);
  const nuevas = candidatas
    .filter((c) => c.state === 0 && c.direction === 'reconocer')
    .sort((a, b) => Number(a.origin === 'base') - Number(b.origin === 'base') || a.orden - b.orden);

  const pendientes = unaPorPalabra([...vencidas, ...promovidas], Infinity, vistas);
  const repasos = pendientes.slice(0, Math.max(0, ajustes.maxRepasos - hechas.repasos));
  const atrasadas = pendientes.length - repasos.length;

  let cupoNuevas = Math.max(0, ajustes.nuevasPorDia - hechas.nuevas);
  // Si hay repasos atrasados, entran la mitad de palabras nuevas: así la montaña baja en vez de crecer.
  if (atrasadas > 0) cupoNuevas = Math.floor(cupoNuevas / 2);

  return { fichas: [...repasos, ...unaPorPalabra(nuevas, cupoNuevas, vistas)], atrasadas };
}

// Qué tan cerca estoy de olvidarla: tiempo desde el último repaso dividido por su estabilidad.
// Las que estoy aprendiendo (pasos de minutos) van primero.
function riesgo(c: Candidata, ahora: number): number {
  // MAX_VALUE y no Infinity: Infinity - Infinity da NaN y desordena el sort.
  if (c.state === 1 || c.state === 3 || c.last_review === null) return Number.MAX_VALUE;
  return (ahora - c.last_review) / DIA / Math.max(c.stability, 0.1);
}

// Una sola ficha por palabra en la sesión: si tocan inglés → español y español → inglés, sale la primera.
function unaPorPalabra<T extends Candidata>(lista: T[], cupo: number, vistas: Set<string>): T[] {
  const elegidas: T[] = [];
  for (const c of lista) {
    if (elegidas.length >= cupo) break;
    if (vistas.has(c.note_id)) continue;
    vistas.add(c.note_id);
    elegidas.push(c);
  }
  return elegidas;
}

// Las que estoy aprendiendo vuelven en minutos (1 o 10): si es antes de 20, se repiten al final
// de esta misma sesión en vez de esperar a que la abra otra vez.
export const VENTANA_REPETIR = 20 * MINUTO;

export function reencolar<T extends Candidata>(cola: T[], respondida: T, ahora: number): T[] {
  return respondida.due - ahora <= VENTANA_REPETIR ? [...cola, respondida] : cola;
}
