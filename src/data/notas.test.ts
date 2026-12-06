/** @jest-environment node */
import { sugerirTemas } from '../domain/temas';
import { DIA } from '../domain/tiempo';
import { migrate, type Db } from './database';
import { crearDbPrueba } from './dbPrueba';
import { guardarRepaso, listarEtiquetas, sesionDeHoy } from './fichas';
import { MAZO_A1, VERSION_MAZO_A1 } from './mazoA1';
import {
  agregarNota,
  borrarNota,
  buscarRepetida,
  detalleNota,
  editarNota,
  indiceDeTemas,
  listarCuaderno,
  type DatosNota,
} from './notas';
import { idDelMazo, sembrarMazo } from './semilla';

const ahora = Date.UTC(2026, 11, 5, 15);

async function db(): Promise<Db> {
  const d = await crearDbPrueba();
  await migrate(d);
  await sembrarMazo(
    d,
    [
      { tema: 'Saludos', palabras: [['Nice to meet you.', 'Mucho gusto.']] },
      { tema: 'Transporte', palabras: [['car', 'carro', 'My car is red.']] },
    ],
    1,
    ahora,
  );
  return d;
}

const nota = (cambios: Partial<DatosNota>): DatosNota => ({
  en: 'motorcycle',
  es: 'moto',
  example: null,
  comment: null,
  level: 'A1',
  temas: [],
  ...cambios,
});

test('agregar con un tema nuevo abre la sección y crea sus dos fichas', async () => {
  const d = await db();
  const id = await agregarNota(
    d,
    nota({ en: ' football ', es: 'fútbol', temas: ['Deportes', ' deportes ', 'Transporte', ''] }),
    ahora,
  );
  expect(await detalleNota(d, id)).toMatchObject({
    en: 'football',
    origin: 'cuaderno',
    temas: ['Deportes', 'Transporte'],
    stage: 1,
    proxima: null,
    aciertos: 0,
    fallos: 0,
  });
  expect(await listarEtiquetas(d)).toEqual([
    { name: 'Saludos', total: 1 },
    { name: 'Transporte', total: 2 },
    { name: 'Deportes', total: 1 },
  ]);
  expect(
    await d.getAllAsync('SELECT direction FROM cards WHERE note_id = ? ORDER BY id', [id]),
  ).toEqual([{ direction: 'producir' }, { direction: 'reconocer' }]);
});

test('encuentra la repetida aunque cambien las mayúsculas o los signos', async () => {
  const d = await db();
  expect((await buscarRepetida(d, '  nice to meet you'))?.id).toBe(idDelMazo('Nice to meet you.'));
  expect(await buscarRepetida(d, 'Nice to meet you!', idDelMazo('Nice to meet you.'))).toBeNull();
  expect(await buscarRepetida(d, 'nice')).toBeNull();
});

test('editar cambia el texto y los temas sin borrar lo estudiado; borrar quita todo', async () => {
  const d = await db();
  const car = idDelMazo('car');
  await guardarRepaso(d, `${car}:r`, 'bien', 'sesion', ahora);
  await guardarRepaso(d, `${car}:r`, 'otraVez', 'sesion', ahora + DIA);
  await editarNota(
    d,
    car,
    nota({ en: 'car', es: 'carro, auto', temas: ['Transporte', 'Ciudad'] }),
    ahora,
  );
  expect(await detalleNota(d, car)).toMatchObject({
    es: 'carro, auto',
    example: null,
    temas: ['Transporte', 'Ciudad'],
    aciertos: 1,
    fallos: 1,
  });
  expect((await detalleNota(d, car))!.proxima).toBeGreaterThan(ahora + DIA);
  await borrarNota(d, car);
  expect(await detalleNota(d, car)).toBeNull();
});

test('el cuaderno pone mis palabras primero, busca y filtra', async () => {
  const d = await db();
  await agregarNota(d, nota({ en: 'bike', es: 'bicicleta' }), ahora);
  await agregarNota(d, nota({ en: '50% off', es: 'mitad de precio' }), ahora + 1);
  const en = async (f: Parameters<typeof listarCuaderno>[1]) =>
    (await listarCuaderno(d, f)).map((n) => n.en);
  expect(await en({})).toEqual(['50% off', 'bike', 'Nice to meet you.', 'car']);
  expect(await en({ busqueda: 'CARR' })).toEqual(['car']);
  // El % se busca tal cual, no como comodín.
  expect(await en({ busqueda: '%' })).toEqual(['50% off']);
  expect(await en({ soloMias: true, tipo: 'palabra' })).toEqual(['bike']);
});

test('sugiere el tema con lo que ya hay guardado', async () => {
  const d = await db();
  expect(
    sugerirTemas('I wash my car', 'Lavo mi carro', await indiceDeTemas(d)).vocabulario,
  ).toEqual(['Transporte']);
});

test('con todo el mazo sin estudiar, la sesión trae primero la palabra de clase', async () => {
  const d = await crearDbPrueba();
  await migrate(d);
  await sembrarMazo(d, MAZO_A1, VERSION_MAZO_A1, ahora);
  const id = await agregarNota(d, nota({ en: 'bike', es: 'bicicleta' }), ahora);
  const { fichas } = await sesionDeHoy(d, ahora, { nuevasPorDia: 2, maxRepasos: 60 });
  const primera = MAZO_A1[0]!.palabras[0]![0];
  expect(fichas.map((c) => c.id)).toEqual([`${id}:r`, `${idDelMazo(primera)}:r`]);
});
