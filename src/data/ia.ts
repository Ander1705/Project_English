import { TASA_COP_POR_DEFECTO, TOPE_COP_POR_DEFECTO, type Uso } from '../domain/cost';
import { inicioDelMesBogota } from '../domain/tiempo';
import { leerAjuste, type Db } from './database';

export type AjustesIA = { proveedor: string | null; topeCop: number; tasaCop: number };

const numero = (valor: string | null, otro: number) => {
  const n = Number(valor);
  return valor !== null && Number.isFinite(n) && n >= 0 ? n : otro;
};

export async function ajustesIA(db: Db): Promise<AjustesIA> {
  const [proveedor, tope, tasa] = await Promise.all([
    leerAjuste(db, 'ia_proveedor'),
    leerAjuste(db, 'ia_tope_cop'),
    leerAjuste(db, 'ia_tasa_cop'),
  ]);
  return {
    proveedor,
    topeCop: numero(tope, TOPE_COP_POR_DEFECTO),
    tasaCop: numero(tasa, TASA_COP_POR_DEFECTO),
  };
}

export async function gastoDelMes(
  db: Db,
  ahora: number,
): Promise<{ cop: number; llamadas: number }> {
  const fila = await db.getFirstAsync<{ cop: number; llamadas: number }>(
    'SELECT COALESCE(SUM(cost_cop), 0) AS cop, COUNT(*) AS llamadas FROM ai_usage WHERE created_at >= ?',
    [inicioDelMesBogota(ahora)],
  );
  return { cop: fila?.cop ?? 0, llamadas: fila?.llamadas ?? 0 };
}

export async function registrarUso(
  db: Db,
  llamada: {
    proveedor: string;
    modelo: string;
    funcion: string;
    uso: Uso;
    usd: number;
    cop: number;
  },
  ahora: number,
): Promise<void> {
  await db.runAsync(
    `INSERT INTO ai_usage (created_at, provider, model, feature, input_tokens, output_tokens,
      cost_usd, cost_cop) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ahora,
      llamada.proveedor,
      llamada.modelo,
      llamada.funcion,
      llamada.uso.entrada,
      llamada.uso.salida,
      llamada.usd,
      llamada.cop,
    ],
  );
}

export async function leerCache(db: Db, llave: string): Promise<string | null> {
  const fila = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM ai_cache WHERE key = ?',
    [llave],
  );
  return fila?.value ?? null;
}

export async function guardarCache(db: Db, llave: string, valor: string, ahora: number) {
  await db.runAsync('INSERT OR REPLACE INTO ai_cache (key, value, created_at) VALUES (?, ?, ?)', [
    llave,
    valor,
    ahora,
  ]);
}
