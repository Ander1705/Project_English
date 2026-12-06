/** @jest-environment node */
import { z } from 'zod';

import { guardarAjuste, migrate, type Db } from '../data/database';
import { crearDbPrueba } from '../data/dbPrueba';
import { gastoDelMes } from '../data/ia';
import { pedir, type Contexto } from './pedir';
import { ErrorIA, type AIProvider, type FuncionIA, type MotivoError } from './tipos';

const ahora = Date.UTC(2026, 11, 6, 15);

const saludo: FuncionIA<string, { es: string }> = {
  id: 'saludo',
  version: 1,
  sistema: 'Traduce.',
  armar: (en) => en,
  esquema: z.object({ es: z.string() }),
  cachear: true,
  simulada: () => ({ es: 'hola' }),
};

// Proveedor falso: responde en orden lo que se le da y cuenta cuántas veces lo llamaron.
function falso(respuestas: string[], precio = { entrada: 0, salida: 0 }) {
  const llamadas: string[] = [];
  const proveedor: AIProvider = {
    id: 'gemini',
    nombre: 'falso',
    modelo: 'falso-1',
    precio,
    necesitaClave: true,
    async generar(pedido) {
      llamadas.push(pedido.texto);
      return { texto: respuestas[llamadas.length - 1] ?? '', uso: { entrada: 1000, salida: 200 } };
    },
  };
  return { proveedor, llamadas };
}

async function contexto(proveedor: AIProvider, cambios: Partial<Contexto> = {}): Promise<Contexto> {
  const db: Db = await crearDbPrueba();
  await migrate(db);
  return { db, proveedor, clave: 'clave', enLinea: true, ahora, ...cambios };
}

const motivo = (p: Promise<unknown>) =>
  p.then(
    () => 'sin error',
    (e: unknown) => (e instanceof ErrorIA ? e.motivo : 'otro error') as MotivoError | string,
  );

test('valida la respuesta, registra el uso y la segunda vez sale de la caché', async () => {
  const { proveedor, llamadas } = falso(['```json\n{"es": "hola"}\n```']);
  const ctx = await contexto(proveedor);
  expect(await pedir(ctx, saludo, 'hello')).toEqual({ es: 'hola' });
  expect(await pedir(ctx, saludo, 'hello')).toEqual({ es: 'hola' });
  expect(llamadas).toEqual(['hello']);
  expect(await gastoDelMes(ctx.db, ahora)).toEqual({ cop: 0, llamadas: 1 });
});

test('si responde algo que no sirve, lo pide una vez más; si otra vez falla, avisa', async () => {
  const bien = falso(['no es json', '{"es": "hola"}']);
  expect(await pedir(await contexto(bien.proveedor), saludo, 'hello')).toEqual({ es: 'hola' });
  expect(bien.llamadas).toHaveLength(2);

  const mal = falso(['{"en": "hello"}', 'nada']);
  const ctx = await contexto(mal.proveedor);
  expect(await motivo(pedir(ctx, saludo, 'hello'))).toBe('respuesta');
  // Las dos llamadas quedan registradas: también se gastaron.
  expect((await gastoDelMes(ctx.db, ahora)).llamadas).toBe(2);
});

test('sin clave o sin internet no llama; el simulado sí funciona sin internet', async () => {
  const { proveedor, llamadas } = falso(['{"es": "hola"}']);
  expect(await motivo(pedir(await contexto(proveedor, { clave: null }), saludo, 'x'))).toBe(
    'sin-clave',
  );
  expect(await motivo(pedir(await contexto(proveedor, { enLinea: false }), saludo, 'x'))).toBe(
    'sin-internet',
  );
  expect(llamadas).toEqual([]);
  const simulado = { ...proveedor, id: 'simulado' as const, necesitaClave: false };
  const ctx = await contexto(simulado, { clave: null, enLinea: false });
  expect(await pedir(ctx, saludo, 'x')).toEqual({ es: 'hola' });
});

test('el tope del mes bloquea la IA de pago, pero no la gratuita', async () => {
  // 1000 tokens de entrada a $1 y 200 de salida a $5 por millón = $0,002 = 6,4 COP por llamada.
  const pago = falso(Array(5).fill('{"es": "hola"}'), { entrada: 1, salida: 5 });
  const ctx = await contexto(pago.proveedor);
  await guardarAjuste(ctx.db, 'ia_tope_cop', '10');
  expect(await pedir(ctx, saludo, 'one')).toEqual({ es: 'hola' });
  expect((await gastoDelMes(ctx.db, ahora)).cop).toBeCloseTo(6.4);
  expect(await pedir(ctx, saludo, 'two')).toEqual({ es: 'hola' });
  expect(await motivo(pedir(ctx, saludo, 'three'))).toBe('tope');
  // El mes siguiente vuelve a funcionar.
  const enero = { ...ctx, ahora: Date.UTC(2027, 0, 2, 15) };
  expect(await pedir(enero, saludo, 'three')).toEqual({ es: 'hola' });

  const gratis = falso(['{"es": "hola"}']);
  const ctxGratis = await contexto(gratis.proveedor);
  await guardarAjuste(ctxGratis.db, 'ia_tope_cop', '0');
  expect(await pedir(ctxGratis, saludo, 'one')).toEqual({ es: 'hola' });
});
