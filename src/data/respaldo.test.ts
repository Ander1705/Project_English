import { guardarAjuste, leerAjuste, migrate, type Db } from './database';
import { crearDbPrueba } from './dbPrueba';
import { guardarError } from './errores';
import { guardarRepaso } from './fichas';
import { cargarRespaldo, exportar, leerRespaldo, type Respaldo } from './respaldo';
import { idDelMazo, sembrarMazo } from './semilla';

const ahora = Date.UTC(2026, 11, 7, 15);

async function dbCon(palabras: [string, string][], voz: string): Promise<Db> {
  const db = await crearDbPrueba();
  await migrate(db);
  await sembrarMazo(db, [{ tema: 'Casa', palabras }], 1, ahora);
  await guardarAjuste(db, 'voz', voz);
  return db;
}

const contar = async (db: Db, tabla: string) =>
  (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla}`, []))!.n;

test('un respaldo trae palabras, repasos, errores y ajustes, pero no la voz del otro celular', async () => {
  const origen = await dbCon(
    [
      ['kitchen', 'cocina'],
      ['door', 'puerta'],
    ],
    'voz-del-otro',
  );
  await guardarRepaso(origen, `${idDelMazo('kitchen')}:r`, 'bien', 'sesion', ahora);
  await guardarError(
    origen,
    {
      noteId: idDelMazo('kitchen'),
      escrita: 'I cook in kitchen.',
      corregida: 'I cook in the kitchen.',
      explicacion: 'Falta "the".',
    },
    ahora,
  );
  await guardarAjuste(origen, 'tema', 'oscuro');
  await origen.runAsync('INSERT INTO ai_cache (key, value, created_at) VALUES (?, ?, ?)', [
    'k',
    'v',
    ahora,
  ]);

  const leido = leerRespaldo(JSON.stringify(await exportar(origen, ahora)));
  expect(leido.ok && leido.palabras).toBe(2);
  if (!leido.ok) return;

  const destino = await dbCon([['bread', 'pan']], 'voz-de-este');
  await cargarRespaldo(destino, leido.respaldo);
  for (const tabla of ['notes', 'cards', 'review_logs', 'tags', 'note_tags', 'mistakes']) {
    expect([tabla, await contar(destino, tabla)]).toEqual([tabla, await contar(origen, tabla)]);
  }
  expect(await destino.getAllAsync('SELECT en FROM notes ORDER BY en', [])).toEqual([
    { en: 'door' },
    { en: 'kitchen' },
  ]);
  expect(await leerAjuste(destino, 'tema')).toBe('oscuro');
  expect(await leerAjuste(destino, 'voz')).toBe('voz-de-este');
  expect(await contar(destino, 'ai_cache')).toBe(0);
});

test('un archivo que no es respaldo, o de una versión más nueva, no se carga', () => {
  expect(leerRespaldo('hola').ok).toBe(false);
  expect(leerRespaldo('{"app":"otra","version":1,"creado":0,"tablas":{}}').ok).toBe(false);
  const futuro = leerRespaldo('{"app":"eco","version":99,"creado":0,"tablas":{}}');
  expect(futuro.ok ? '' : futuro.motivo).toMatch(/más nueva/);
});

test('si una fila no sirve, no cambia nada; las columnas que no existen se ignoran', async () => {
  const db = await dbCon([['bread', 'pan']], 'voz');
  const fila = { id: 'x', en: 'cat', es: 'gato', origin: 'cuaderno', created_at: 0, updated_at: 0 };
  const respaldo = (notas: Record<string, string | number>[]): Respaldo => ({
    app: 'eco',
    version: 1,
    creado: ahora,
    tablas: { notes: notas },
  });
  // Un nombre de columna raro (podría ser SQL) no entra en la consulta.
  await cargarRespaldo(db, respaldo([{ ...fila, 'en) VALUES (1); DROP TABLE notes; --': 1 }]));
  expect(await db.getAllAsync('SELECT en FROM notes', [])).toEqual([{ en: 'cat' }]);
  // Nivel inválido: falla y la base queda como estaba.
  await expect(cargarRespaldo(db, respaldo([{ ...fila, id: 'y', level: 'Z9' }]))).rejects.toThrow();
  expect(await db.getAllAsync('SELECT en FROM notes', [])).toEqual([{ en: 'cat' }]);
});
