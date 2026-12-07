import { armarPrueba } from '../domain/niveles';
import { migrate } from './database';
import { crearDbPrueba } from './dbPrueba';
import { MAZO_A2 } from './mazoA2';
import {
  abrirNivel,
  nivelesAbiertos,
  notasDelNivel,
  pruebaQueToca,
  sembrarNiveles,
} from './niveles';

const ahora = Date.UTC(2026, 11, 7, 15);

test('A2 se abre con la prueba de A1 y trae su mazo completo', async () => {
  const db = await crearDbPrueba();
  await migrate(db);
  await sembrarNiveles(db, ahora);
  expect(await nivelesAbiertos(db)).toEqual(['A1']);
  expect(await pruebaQueToca(db)).toEqual({ de: 'A1', a: 'A2' });
  expect(await notasDelNivel(db, 'A2')).toEqual([]);

  // La prueba con el mazo A1 de verdad: 20 preguntas de 4 opciones, cada una con su tema.
  const a1 = await notasDelNivel(db, 'A1');
  expect(a1.every((n) => n.tema)).toBe(true);
  const prueba = armarPrueba(a1);
  expect(prueba).toHaveLength(20);
  expect(prueba.every((p) => p.opciones.length === 4)).toBe(true);

  await abrirNivel(db, 'A2', ahora);
  await sembrarNiveles(db, ahora + 1000);
  const entradas = MAZO_A2.reduce((n, t) => n + t.palabras.length, 0);
  // Ninguna se quedó por fuera por repetir una del A1, y volver a sembrar no duplica.
  expect(await notasDelNivel(db, 'A2')).toHaveLength(entradas);
  expect(await nivelesAbiertos(db)).toEqual(['A1', 'A2']);
  // B1 todavía no tiene mazo: no hay prueba que hacer.
  expect(await pruebaQueToca(db)).toBeNull();
});
