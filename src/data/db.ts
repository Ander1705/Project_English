import { openDatabaseAsync } from 'expo-sqlite';

import { DATABASE_NAME, migrate, transaccionesEnFila, type Db } from './database';
import { sembrarNiveles } from './niveles';

let abierta: Promise<Db> | undefined;

// Abre la base una sola vez para toda la app; la primera vez crea las tablas y siembra el mazo A1
// (y el de cada nivel que ya abrí, por si trae palabras nuevas).
export function abrirDb(): Promise<Db> {
  abierta ??= (async () => {
    const db = transaccionesEnFila(await openDatabaseAsync(DATABASE_NAME));
    await migrate(db);
    await sembrarNiveles(db, Date.now());
    return db;
  })().catch((error: unknown) => {
    // Si falla, el siguiente intento vuelve a probar en vez de quedarse con el error guardado.
    abierta = undefined;
    throw error;
  });
  return abierta;
}
