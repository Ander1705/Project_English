import { esHora } from '../domain/recordatorio';
import { AJUSTES_SESION } from '../domain/session';
import { guardarAjuste, leerAjuste, type Db } from './database';

export type DireccionFichas = 'enEs' | 'esEn' | 'mezclado';
export type Tema = 'sistema' | 'claro' | 'oscuro';
export type Movimiento = 'sistema' | 'reducido';

export const NUEVAS_MAXIMO = 30;

// Lo que elijo en Ajustes › Estudio y Apariencia.
export type Preferencias = {
  nuevasPorDia: number;
  direccion: DireccionFichas;
  tema: Tema;
  movimiento: Movimiento;
  // "HH:MM" en hora de Bogotá; "" = apagado.
  recordatorio: string;
};

const LLAVES: Record<keyof Preferencias, string> = {
  nuevasPorDia: 'nuevas_por_dia',
  direccion: 'fichas_direccion',
  tema: 'tema',
  movimiento: 'movimiento',
  recordatorio: 'recordatorio',
};

// Un valor guardado que no es una de las opciones (o no existe) vuelve al de siempre.
const opcion = <T extends string>(valor: string | null, opciones: readonly T[], otra: T): T =>
  opciones.find((o) => o === valor) ?? otra;

export async function preferencias(db: Db): Promise<Preferencias> {
  const [nuevas, direccion, tema, movimiento, recordatorio] = await Promise.all([
    leerAjuste(db, LLAVES.nuevasPorDia),
    leerAjuste(db, LLAVES.direccion),
    leerAjuste(db, LLAVES.tema),
    leerAjuste(db, LLAVES.movimiento),
    leerAjuste(db, LLAVES.recordatorio),
  ]);
  const n = Number(nuevas);
  return {
    nuevasPorDia:
      nuevas !== null && Number.isInteger(n) && n >= 0 && n <= NUEVAS_MAXIMO
        ? n
        : AJUSTES_SESION.nuevasPorDia,
    direccion: opcion(direccion, ['enEs', 'esEn', 'mezclado'], 'enEs'),
    tema: opcion(tema, ['sistema', 'claro', 'oscuro'], 'sistema'),
    movimiento: opcion(movimiento, ['sistema', 'reducido'], 'sistema'),
    recordatorio: recordatorio && esHora(recordatorio) ? recordatorio : '',
  };
}

export function guardarPreferencia<K extends keyof Preferencias>(
  db: Db,
  clave: K,
  valor: Preferencias[K],
): Promise<void> {
  return guardarAjuste(db, LLAVES[clave], String(valor));
}
