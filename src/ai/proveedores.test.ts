import { claude } from './claude';
import { gemini } from './gemini';
import { ErrorIA } from './tipos';

// Respuestas falsas del servidor, en orden: así se prueba sin internet y sin clave de verdad.
function servidor(...respuestas: { estado: number; cuerpo: unknown }[]) {
  const llamadas: string[] = [];
  globalThis.fetch = jest.fn(async (url: string) => {
    llamadas.push(url);
    const r = respuestas.shift()!;
    return { status: r.estado, ok: r.estado < 300, json: async () => r.cuerpo };
  }) as unknown as typeof fetch;
  return llamadas;
}

const pedido = { sistema: 'Solo JSON', texto: 'hola', simulada: null };

async function motivo(promesa: Promise<unknown>) {
  try {
    await promesa;
  } catch (e) {
    if (e instanceof ErrorIA) return [e.motivo, e.detalle];
  }
  return null;
}

test('Claude: junta el texto y cuenta los tokens', async () => {
  servidor({
    estado: 200,
    cuerpo: {
      content: [
        { type: 'thinking', thinking: '' },
        { type: 'text', text: '{"ok": true}' },
      ],
      usage: { input_tokens: 30, output_tokens: 12 },
    },
  });
  expect(await claude.generar(pedido, 'sk-prueba')).toEqual({
    texto: '{"ok": true}',
    uso: { entrada: 30, salida: 12 },
  });
});

test('Claude: cada error con su mensaje', async () => {
  const error = (estado: number, type: string, message: string) => ({
    estado,
    cuerpo: { type: 'error', error: { type, message } },
  });
  servidor(error(401, 'authentication_error', 'invalid x-api-key'));
  expect(await motivo(claude.generar(pedido, 'sk-mala'))).toEqual([
    'clave',
    '401 authentication_error invalid x-api-key',
  ]);
  servidor(error(400, 'invalid_request_error', 'Your credit balance is too low.'));
  expect((await motivo(claude.generar(pedido, 'sk')))?.[0]).toBe('saldo');
  servidor(error(529, 'overloaded_error', 'Overloaded'));
  expect((await motivo(claude.generar(pedido, 'sk')))?.[0]).toBe('ocupado');
  expect(await motivo(claude.generar(pedido, null))).toEqual(['sin-clave', undefined]);
});

test('Gemini: si el modelo principal está saturado, responde el de respaldo', async () => {
  const llamadas = servidor(
    { estado: 503, cuerpo: { error: { message: 'overloaded', status: 'UNAVAILABLE' } } },
    {
      estado: 200,
      cuerpo: {
        candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
        usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 4, thoughtsTokenCount: 6 },
      },
    },
  );
  const r = await gemini.generar(pedido, 'clave');
  expect(llamadas).toHaveLength(2);
  expect(r).toEqual({
    texto: '{"ok":true}',
    modelo: 'gemini-3.5-flash-lite',
    uso: { entrada: 9, salida: 10 },
  });
});

test('Gemini: si el primer modelo llegó a su límite gratuito, responde el segundo', async () => {
  servidor(
    { estado: 429, cuerpo: { error: { message: 'quota', status: 'RESOURCE_EXHAUSTED' } } },
    { estado: 200, cuerpo: { candidates: [{ content: { parts: [{ text: '{}' }] } }] } },
  );
  expect((await gemini.generar(pedido, 'clave')).modelo).toBe('gemini-3.5-flash-lite');
  servidor(
    { estado: 429, cuerpo: { error: { message: 'quota', status: 'RESOURCE_EXHAUSTED' } } },
    { estado: 429, cuerpo: { error: { message: 'quota', status: 'RESOURCE_EXHAUSTED' } } },
  );
  expect((await motivo(gemini.generar(pedido, 'clave')))?.[0]).toBe('limite');
});

test('Gemini: los errores llevan el detalle del servidor', async () => {
  servidor({
    estado: 400,
    cuerpo: { error: { message: 'API key not valid.', status: 'INVALID_ARGUMENT' } },
  });
  expect(await motivo(gemini.generar(pedido, 'mala'))).toEqual([
    'clave',
    'gemini-3.6-flash: 400 INVALID_ARGUMENT API key not valid.',
  ]);
  // Los dos modelos fallan: queda el último error.
  servidor(
    { estado: 404, cuerpo: { error: { message: 'not found', status: 'NOT_FOUND' } } },
    { estado: 404, cuerpo: { error: { message: 'not found', status: 'NOT_FOUND' } } },
  );
  expect(await motivo(gemini.generar(pedido, 'clave'))).toEqual([
    'red',
    'gemini-3.5-flash-lite: 404 NOT_FOUND not found',
  ]);
  globalThis.fetch = jest.fn(async () => {
    throw new TypeError('Network request failed');
  }) as unknown as typeof fetch;
  expect(await motivo(gemini.generar(pedido, 'clave'))).toEqual([
    'red',
    'gemini-3.5-flash-lite: Network request failed',
  ]);
});

test('Gemini: si el primer modelo no responde a tiempo, contesta el segundo', async () => {
  let llamadas = 0;
  globalThis.fetch = jest.fn(async (_url: string, opciones: RequestInit) => {
    llamadas += 1;
    if (llamadas === 1) {
      // Se queda pegado hasta que la app corta la espera.
      return new Promise((_listo, falla) =>
        opciones.signal?.addEventListener('abort', () => falla(new Error('aborted'))),
      );
    }
    return {
      status: 200,
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] }),
    };
  }) as unknown as typeof fetch;
  jest.useFakeTimers();
  const respuesta = gemini.generar(pedido, 'clave');
  await jest.advanceTimersByTimeAsync(15_000);
  jest.useRealTimers();
  expect(await respuesta).toEqual({
    texto: '{"ok":true}',
    modelo: 'gemini-3.5-flash-lite',
    uso: { entrada: 0, salida: 0 },
  });
});
