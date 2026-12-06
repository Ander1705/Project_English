import type { Db } from '../data/database';
import { ajustesIA, gastoDelMes, guardarCache, leerCache, registrarUso } from '../data/ia';
import { costoUsd, esGratis, estadoTope } from '../domain/cost';
import { ErrorIA, type AIProvider, type FuncionIA, type Pedido } from './tipos';

// Todo lo que pedir necesita de afuera. Llega como parámetro para poder probarlo sin celular.
export type Contexto = {
  db: Db;
  proveedor: AIProvider;
  clave: string | null;
  enLinea: boolean;
  ahora: number;
};

// Algunos modelos envuelven el JSON en ```json … ```: se quita antes de leerlo.
function leerJson(texto: string): unknown {
  const limpio = texto
    .trim()
    .replace(/^```(?:json)?\s*/, '')
    .replace(/\s*```$/, '');
  try {
    return JSON.parse(limpio);
  } catch {
    return undefined;
  }
}

// La única puerta a la IA: revisa la caché, la clave, el internet y el tope del mes; llama al
// proveedor, valida la respuesta con su esquema (una segunda oportunidad si viene mal) y registra
// el gasto de cada llamada.
export async function pedir<E, S>(
  ctx: Contexto,
  funcion: FuncionIA<E, S>,
  entrada: E,
  imagen?: Pedido['imagen'],
): Promise<S> {
  const { db, proveedor, clave, enLinea, ahora } = ctx;
  const texto = funcion.armar(entrada);
  // Con foto no se guarda: la misma foto casi nunca se vuelve a mandar.
  const llave = funcion.cachear && !imagen ? `${funcion.id}:${funcion.version}:${texto}` : null;
  if (llave) {
    const guardada = await leerCache(db, llave);
    const valida = guardada === null ? null : funcion.esquema.safeParse(leerJson(guardada));
    if (valida?.success) return valida.data;
  }

  if (proveedor.necesitaClave && !clave) throw new ErrorIA('sin-clave');
  if (proveedor.id !== 'simulado' && !enLinea) throw new ErrorIA('sin-internet');
  const { topeCop, tasaCop } = await ajustesIA(db);
  if (!esGratis(proveedor.precio)) {
    const { cop } = await gastoDelMes(db, ahora);
    if (estadoTope(cop, topeCop) === 'bloqueado') throw new ErrorIA('tope');
  }

  for (let intento = 0; intento < 2; intento += 1) {
    const r = await proveedor.generar(
      { sistema: funcion.sistema, texto, imagen, simulada: funcion.simulada(entrada) },
      clave,
    );
    const usd = costoUsd(r.uso, proveedor.precio);
    await registrarUso(
      db,
      {
        proveedor: proveedor.id,
        modelo: r.modelo ?? proveedor.modelo,
        funcion: funcion.id,
        uso: r.uso,
        usd,
        cop: usd * tasaCop,
      },
      ahora,
    );
    const valida = funcion.esquema.safeParse(leerJson(r.texto));
    if (valida.success) {
      if (llave) await guardarCache(db, llave, JSON.stringify(valida.data), ahora);
      return valida.data;
    }
  }
  throw new ErrorIA('respuesta');
}
