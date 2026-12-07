import { z } from 'zod';

import { MIGRATIONS, type Db, type SqlValue } from './database';

// En orden: cada tabla va después de las que necesita (una ficha necesita su palabra).
// ai_cache no va: son respuestas de la IA que se pueden volver a pedir, y es lo que más pesa.
// La clave de la IA tampoco: vive cifrada fuera de la base.
const TABLAS = [
  'notes',
  'cards',
  'review_logs',
  'tags',
  'note_tags',
  'mistakes',
  'ai_usage',
  'settings',
] as const;

// La voz elegida es de este celular (otro celular tiene otras voces): no viaja en el respaldo.
const soloDeEsteCelular = (tabla: string) => (tabla === 'settings' ? " WHERE key != 'voz'" : '');

const fila = z.record(z.string(), z.union([z.string(), z.number(), z.null()]));
const esquema = z.object({
  app: z.literal('eco'),
  version: z.number().int().positive(),
  creado: z.number(),
  tablas: z.record(z.string(), z.array(fila)),
});
export type Respaldo = z.infer<typeof esquema>;

export async function exportar(db: Db, ahora: number): Promise<Respaldo> {
  const tablas: Respaldo['tablas'] = {};
  for (const tabla of TABLAS) {
    tablas[tabla] = await db.getAllAsync<Record<string, SqlValue>>(
      `SELECT * FROM ${tabla}${soloDeEsteCelular(tabla)}`,
      [],
    );
  }
  return { app: 'eco', version: MIGRATIONS.length, creado: ahora, tablas };
}

export type RespaldoLeido =
  { ok: true; respaldo: Respaldo; palabras: number } | { ok: false; motivo: string };

// Revisa el archivo antes de tocar nada.
export function leerRespaldo(texto: string): RespaldoLeido {
  let datos: unknown = null;
  try {
    datos = JSON.parse(texto);
  } catch {
    // Sigue: el esquema lo rechaza.
  }
  const leido = esquema.safeParse(datos);
  if (!leido.success) return { ok: false, motivo: 'Ese archivo no es un respaldo de Eco.' };
  if (leido.data.version > MIGRATIONS.length) {
    return {
      ok: false,
      motivo:
        'Ese respaldo es de una versión más nueva de Eco. Actualiza la app y vuelve a cargarlo.',
    };
  }
  return { ok: true, respaldo: leido.data, palabras: leido.data.tablas.notes?.length ?? 0 };
}

// Reemplaza todo por lo del respaldo en una sola transacción: si algo falla, no cambia nada.
// shortcut: un INSERT por fila; con decenas de miles de repasos tardaría segundos, agrupar filas
// si se nota lento.
export async function cargarRespaldo(db: Db, respaldo: Respaldo): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const tabla of [...TABLAS].reverse()) {
      await db.runAsync(`DELETE FROM ${tabla}${soloDeEsteCelular(tabla)}`, []);
    }
    for (const tabla of TABLAS) {
      // Solo columnas que existen: los nombres vienen del archivo y van dentro del SQL.
      const columnas = new Set(
        (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${tabla})`, [])).map(
          (c) => c.name,
        ),
      );
      for (const datos of respaldo.tablas[tabla] ?? []) {
        if (tabla === 'settings' && datos.key === 'voz') continue;
        const llaves = Object.keys(datos).filter((llave) => columnas.has(llave));
        if (llaves.length === 0) continue;
        await db.runAsync(
          `INSERT INTO ${tabla} (${llaves.join(', ')}) VALUES (${llaves.map(() => '?').join(', ')})`,
          llaves.map((llave) => datos[llave] ?? null),
        );
      }
    }
  });
}
