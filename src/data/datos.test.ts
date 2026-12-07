/** @jest-environment node */
import { DIA, MINUTO } from '../domain/tiempo';
import { guardarPreferencia, preferencias } from './ajustes';
import { guardarAjuste, MIGRATIONS, migrate, transaccionesEnFila, type Db } from './database';
import { crearDbPrueba } from './dbPrueba';
import { erroresDeNota, guardarError } from './errores';
import {
  guardarRepaso,
  listarEtiquetas,
  listarNotas,
  palabrasConocidas,
  sesionDeHoy,
} from './fichas';
import { MAZO_A1, VERSION_MAZO_A1 } from './mazoA1';
import { dominioPorNivel, masDificiles, palabrasPorEtapa, repasosPorDia } from './progreso';
import { idDelMazo, sembrarMazo, type TemaMazo } from './semilla';

const ahora = Date.UTC(2026, 11, 5, 15);
const mini: TemaMazo[] = [
  {
    tema: 'Casa',
    palabras: [
      ['kitchen', 'cocina', 'The kitchen is small.'],
      ['door', 'puerta'],
    ],
  },
  { tema: 'Comida', palabras: [['bread', 'pan']] },
];

async function dbSembrada(): Promise<Db> {
  const db = await crearDbPrueba();
  await migrate(db);
  await sembrarMazo(db, mini, 1, ahora);
  return db;
}

const contar = async (db: Db, tabla: string) =>
  (await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabla}`, []))!.n;

test('migrar deja la base en la última versión y se puede repetir', async () => {
  const db = await crearDbPrueba();
  await migrate(db);
  await migrate(db);
  const fila = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  expect(fila?.user_version).toBe(MIGRATIONS.length);
});

test('sembrar crea cada palabra con sus dos fichas y su tema, una sola vez', async () => {
  const db = await dbSembrada();
  await sembrarMazo(db, mini, 1, ahora);
  expect(await contar(db, 'notes')).toBe(3);
  expect(await contar(db, 'cards')).toBe(6);
  expect(await listarEtiquetas(db)).toEqual([
    { name: 'Casa', total: 2 },
    { name: 'Comida', total: 1 },
  ]);
  const ficha = await db.getFirstAsync<{ state: number; due: number; direction: string }>(
    'SELECT state, due, direction FROM cards WHERE id = ?',
    [`${idDelMazo('kitchen')}:p`],
  );
  expect(ficha).toEqual({ state: 0, due: ahora, direction: 'producir' });
});

test('al subir la versión agrega lo nuevo sin pisar ni revivir ni repetir', async () => {
  const db = await dbSembrada();
  await db.runAsync("UPDATE notes SET es = 'mi cocina' WHERE id = ?", [idDelMazo('kitchen')]);
  // Borró una palabra base y ya tenía "You know?" en su cuaderno.
  await db.runAsync('DELETE FROM notes WHERE id = ?', [idDelMazo('bread')]);
  await db.runAsync(
    `INSERT INTO notes (id, en, es, origin, created_at, updated_at)
    VALUES ('c-1', 'You know?', '¿sabes?', 'cuaderno', 0, 0)`,
    [],
  );
  const mas: TemaMazo[] = [
    ...mini,
    { tema: 'Casa', desde: 2, palabras: [['window', 'ventana']] },
    { tema: 'Comodines para hablar', desde: 2, palabras: [['you know', '¿sabes?']] },
  ];
  await sembrarMazo(db, mas, 2, ahora);
  // kitchen, door, la de su cuaderno y window: bread no vuelve y "you know" no se repite.
  expect(await contar(db, 'notes')).toBe(4);
  expect(await contar(db, 'cards')).toBe(8);
  expect(
    await db.getFirstAsync('SELECT 1 AS hay FROM notes WHERE id = ?', [idDelMazo('bread')]),
  ).toBeNull();
  const cocina = await db.getFirstAsync<{ es: string }>('SELECT es FROM notes WHERE id = ?', [
    idDelMazo('kitchen'),
  ]);
  expect(cocina?.es).toBe('mi cocina');
});

test('listarNotas filtra por tema y por difíciles', async () => {
  const db = await dbSembrada();
  expect((await listarNotas(db, { etiqueta: 'Casa' })).map((n) => n.en)).toEqual([
    'kitchen',
    'door',
  ]);
  expect(await listarNotas(db, { soloDificiles: true })).toEqual([]);
  await db.runAsync('UPDATE cards SET lapses = 2 WHERE id = ?', [`${idDelMazo('door')}:r`]);
  expect(await listarNotas(db, { soloDificiles: true })).toEqual([
    {
      id: idDelMazo('door'),
      en: 'door',
      es: 'puerta',
      example: null,
      estabilidadR: 0,
      estabilidadP: 0,
    },
  ]);
  expect(await listarNotas(db, { nivel: 'A2' })).toEqual([]);
  // Trae cuántos días aguanta cada ficha, para que Solo fichas deje al final las que domino.
  await db.runAsync('UPDATE cards SET stability = 25 WHERE id = ?', [`${idDelMazo('door')}:p`]);
  const [puerta] = await listarNotas(db, { soloDificiles: true });
  expect([puerta?.estabilidadR, puerta?.estabilidadP]).toEqual([0, 25]);
});

test('Mis errores: las que respondí Otra vez desde una fecha', async () => {
  const db = await dbSembrada();
  await guardarRepaso(db, `${idDelMazo('door')}:r`, 'otraVez', 'sesion', ahora - 20 * DIA);
  await guardarRepaso(db, `${idDelMazo('bread')}:p`, 'otraVez', 'fichas', ahora);
  await guardarRepaso(db, `${idDelMazo('kitchen')}:r`, 'bien', 'sesion', ahora);
  const en = async (desde: number) =>
    (await listarNotas(db, { erroresDesde: desde })).map((n) => n.en);
  expect(await en(ahora - 14 * DIA)).toEqual(['bread']);
  expect(await en(ahora - 30 * DIA)).toEqual(['door', 'bread']);
});

test('Mis errores también trae las palabras con una oración corregida por la IA', async () => {
  const db = await dbSembrada();
  const kitchen = idDelMazo('kitchen');
  const corregida = {
    noteId: kitchen,
    escrita: 'The kitchen are big.',
    corregida: 'The kitchen is big.',
    explicacion: 'Con una sola cocina se usa "is".',
  };
  await guardarError(db, corregida, ahora - 20 * DIA);
  await guardarError(db, { ...corregida, escrita: 'I cook in kitchen.' }, ahora);
  expect((await listarNotas(db, { erroresDesde: ahora - 14 * DIA })).map((n) => n.en)).toEqual([
    'kitchen',
  ]);
  // La más nueva primero.
  expect((await erroresDeNota(db, kitchen)).map((e) => e.written)).toEqual([
    'I cook in kitchen.',
    'The kitchen are big.',
  ]);
  // Si borro la palabra, se van sus errores.
  await db.runAsync('DELETE FROM notes WHERE id = ?', [kitchen]);
  expect(await contar(db, 'mistakes')).toBe(0);
});

test('listarNotas separa palabras sueltas de frases', async () => {
  const db = await crearDbPrueba();
  await migrate(db);
  const saludos: TemaMazo[] = [
    {
      tema: 'Saludos',
      palabras: [
        ['hello', 'hola'],
        ['Nice to meet you.', 'Mucho gusto.'],
        ['get up', 'levantarse'],
      ],
    },
  ];
  await sembrarMazo(db, saludos, 1, ahora);
  const en = async (tipo: 'palabra' | 'frase') =>
    (await listarNotas(db, { tipo, etiqueta: 'Saludos' })).map((n) => n.en);
  expect(await en('palabra')).toEqual(['hello']);
  expect(await en('frase')).toEqual(['Nice to meet you.', 'get up']);
});

test('guardarRepaso cambia la ficha y anota el historial', async () => {
  const db = await dbSembrada();
  const id = `${idDelMazo('kitchen')}:r`;
  await guardarRepaso(db, id, 'bien', 'fichas', ahora, 3200);
  expect(await db.getFirstAsync('SELECT state, due, reps FROM cards WHERE id = ?', [id])).toEqual({
    state: 1,
    due: ahora + 10 * MINUTO,
    reps: 1,
  });
  expect(
    await db.getAllAsync(
      'SELECT card_id, rating, mode, state, stage, reviewed_at, duration_ms FROM review_logs',
      [],
    ),
  ).toEqual([
    {
      card_id: id,
      rating: 3,
      mode: 'fichas',
      state: 0,
      stage: 1,
      reviewed_at: ahora,
      duration_ms: 3200,
    },
  ]);

  // Una ficha que ya no existe no rompe nada ni deja historial.
  await guardarRepaso(db, 'no-existe:r', 'bien', 'fichas', ahora);
  expect(await contar(db, 'review_logs')).toBe(1);
});

test('en la sesión, dos aciertos en días distintos suben la palabra; en Solo fichas no', async () => {
  const db = await dbSembrada();
  const r = `${idDelMazo('kitchen')}:r`;
  const p = `${idDelMazo('kitchen')}:p`;
  await guardarRepaso(db, r, 'bien', 'fichas', ahora);
  expect(await guardarRepaso(db, r, 'bien', 'fichas', ahora + DIA)).toMatchObject({
    antes: 1,
    despues: 1,
  });
  expect(await guardarRepaso(db, r, 'bien', 'sesion', ahora + 2 * DIA)).toMatchObject({
    antes: 1,
    despues: 1,
  });
  expect(await guardarRepaso(db, r, 'facil', 'sesion', ahora + 3 * DIA)).toMatchObject({
    antes: 1,
    despues: 2,
  });
  // Desde la etapa 2 la escalera la mueve la ficha español → inglés, no la de reconocer.
  expect(await guardarRepaso(db, r, 'otraVez', 'sesion', ahora + 4 * DIA)).toMatchObject({
    antes: 2,
    despues: 2,
  });
  expect(await guardarRepaso(db, p, 'otraVez', 'sesion', ahora + 4 * DIA)).toMatchObject({
    antes: 2,
    despues: 1,
  });
  expect(
    await db.getFirstAsync('SELECT stage, stage_streak, stage_day FROM notes WHERE id = ?', [
      idDelMazo('kitchen'),
    ]),
  ).toEqual({ stage: 1, stage_streak: 0, stage_day: '2026-12-09' });
});

test('la sesión de hoy descuenta lo que ya hice y trae de vuelta lo que estoy aprendiendo', async () => {
  const db = await dbSembrada();
  const ids = async (t: number) =>
    (await sesionDeHoy(db, t, { nuevasPorDia: 2, maxRepasos: 60 })).fichas.map((c) => c.id);
  const kitchen = `${idDelMazo('kitchen')}:r`;
  const door = `${idDelMazo('door')}:r`;
  expect(await ids(ahora)).toEqual([kitchen, door]);
  await guardarRepaso(db, kitchen, 'bien', 'sesion', ahora);
  // kitchen vuelve en 10 minutos; del cupo de 2 nuevas queda una.
  expect(await ids(ahora + MINUTO)).toEqual([door]);
  expect(await ids(ahora + 11 * MINUTO)).toEqual([kitchen, door]);
  // Lo de Solo fichas no gasta el cupo de la sesión.
  await guardarRepaso(db, door, 'bien', 'fichas', ahora + 12 * MINUTO);
  expect(await ids(ahora + 12 * MINUTO)).toEqual([kitchen, `${idDelMazo('bread')}:r`]);
});

test('los ajustes de estudio se guardan, y lo que no sirve vuelve al valor de siempre', async () => {
  const db = await dbSembrada();
  expect(await preferencias(db)).toEqual({
    nuevasPorDia: 8,
    direccion: 'enEs',
    tema: 'sistema',
    movimiento: 'sistema',
    recordatorio: '',
  });
  await guardarPreferencia(db, 'nuevasPorDia', 1);
  await guardarPreferencia(db, 'recordatorio', '19:30');
  await guardarPreferencia(db, 'direccion', 'mezclado');
  await guardarPreferencia(db, 'tema', 'oscuro');
  await guardarPreferencia(db, 'movimiento', 'reducido');
  expect(await preferencias(db)).toEqual({
    nuevasPorDia: 1,
    direccion: 'mezclado',
    tema: 'oscuro',
    movimiento: 'reducido',
    recordatorio: '19:30',
  });
  // La sesión de hoy usa el número guardado si no le paso otro.
  expect((await sesionDeHoy(db, ahora)).fichas).toHaveLength(1);
  for (const [llave, valor] of [
    ['nuevas_por_dia', '99'],
    ['nuevas_por_dia', '2.5'],
    ['tema', 'rosado'],
    ['recordatorio', '25:00'],
  ] as const) {
    await guardarAjuste(db, llave, valor);
  }
  expect(await preferencias(db)).toMatchObject({
    nuevasPorDia: 8,
    tema: 'sistema',
    recordatorio: '',
  });
});

test('dos respuestas al mismo tiempo se guardan las dos, aunque antes falle otra', async () => {
  const db = transaccionesEnFila(await dbSembrada());
  const fallida = db.withTransactionAsync(async () => {
    throw new Error('falla a propósito');
  });
  await Promise.all([
    expect(fallida).rejects.toThrow('falla a propósito'),
    guardarRepaso(db, `${idDelMazo('kitchen')}:r`, 'bien', 'fichas', ahora),
    guardarRepaso(db, `${idDelMazo('door')}:r`, 'otraVez', 'fichas', ahora),
  ]);
  expect(await contar(db, 'review_logs')).toBe(2);
});

test('borrar una palabra borra sus fichas, su historial y sus temas', async () => {
  const db = await dbSembrada();
  await guardarRepaso(db, `${idDelMazo('kitchen')}:r`, 'bien', 'fichas', ahora);
  await db.runAsync('DELETE FROM notes WHERE id = ?', [idDelMazo('kitchen')]);
  expect(await contar(db, 'cards')).toBe(4);
  expect(await contar(db, 'review_logs')).toBe(0);
  expect(await contar(db, 'note_tags')).toBe(2);
});

describe('mazo A1', () => {
  const todas = MAZO_A1.flatMap((t) =>
    t.palabras.map((p) => ({ tema: t.tema, en: p[0], es: p[1], ejemplo: p[2] })),
  );

  test('tiene entre 300 y 450 palabras y frases', () => {
    expect(todas.length).toBeGreaterThanOrEqual(300);
    expect(todas.length).toBeLessThanOrEqual(450);
  });

  test('no repite palabras en inglés ni significados en español', () => {
    const repetidas = (lista: string[]) => lista.filter((x, i) => lista.indexOf(x) !== i);
    expect(repetidas(todas.map((p) => idDelMazo(p.en)))).toEqual([]);
    expect(repetidas(todas.map((p) => p.es.toLowerCase()))).toEqual([]);
  });

  test('sin espacios de sobra, y cada ejemplo contiene su palabra (para completar la frase)', () => {
    for (const p of todas) {
      expect([p.en, p.es, p.ejemplo ?? 'x'].every((s) => s === s.trim() && s.length > 0)).toBe(
        true,
      );
      if (p.ejemplo && !/[.?!,']/.test(p.en)) {
        expect(`${p.en} → ${p.ejemplo.toLowerCase().includes(p.en.toLowerCase())}`).toBe(
          `${p.en} → true`,
        );
      }
    }
  });

  test('se siembra completo en una base nueva', async () => {
    const db = await crearDbPrueba();
    await migrate(db);
    await sembrarMazo(db, MAZO_A1, VERSION_MAZO_A1, ahora);
    expect(await contar(db, 'notes')).toBe(todas.length);
    expect(await contar(db, 'cards')).toBe(todas.length * 2);
    expect(await contar(db, 'tags')).toBe(MAZO_A1.length);
  });
});

test('palabras conocidas: solo las que ya repasé', async () => {
  const db = await dbSembrada();
  expect(await palabrasConocidas(db)).toEqual([]);
  await guardarRepaso(db, `${idDelMazo('bread')}:r`, 'bien', 'sesion', ahora);
  await guardarRepaso(db, `${idDelMazo('door')}:r`, 'otraVez', 'fichas', ahora);
  expect((await palabrasConocidas(db)).sort()).toEqual(['bread', 'door']);
});

test('progreso: repasos por día de Bogotá, palabras por etapa, dominio y las más difíciles', async () => {
  const db = await dbSembrada();
  const bread = idDelMazo('bread');
  const door = idDelMazo('door');
  await guardarRepaso(db, `${bread}:r`, 'otraVez', 'sesion', ahora);
  // 10 p. m. en Bogotá ya es el día siguiente en UTC, pero cuenta para el 5.
  await guardarRepaso(db, `${bread}:r`, 'otraVez', 'fichas', Date.UTC(2026, 11, 6, 3));
  await guardarRepaso(db, `${door}:r`, 'otraVez', 'sesion', ahora + DIA);
  expect(await repasosPorDia(db)).toEqual(
    new Map([
      ['2026-12-05', 2],
      ['2026-12-06', 1],
    ]),
  );
  expect(await palabrasPorEtapa(db)).toEqual([1, 2, 0, 0, 0, 0]);
  expect((await masDificiles(db)).map((d) => [d.en, d.fallos])).toEqual([
    ['bread', 2],
    ['door', 1],
  ]);
  expect(await dominioPorNivel(db)).toEqual([{ nivel: 'A1', total: 3, dominadas: 0 }]);
  await db.runAsync('UPDATE notes SET stage = 4 WHERE id = ?', [bread]);
  await db.runAsync('UPDATE cards SET stability = 30 WHERE id = ?', [`${bread}:p`]);
  expect(await dominioPorNivel(db)).toEqual([{ nivel: 'A1', total: 3, dominadas: 1 }]);
});
