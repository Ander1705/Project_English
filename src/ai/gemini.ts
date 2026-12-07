import { postJson } from './http';
import { ErrorIA, type AIProvider, type Pedido, type Respuesta } from './tipos';

type Modelo = { id: string; pensar: 'minimal' | 'low' };

// Medido con el plan gratuito el 2026-12-07, en el mismo momento: los Flash-Lite contestan el
// diccionario y la corrección en 1-5 s, con las mismas correcciones que el 3.6 Flash; el 3.6 Flash
// da algún significado más pero tarda 2-22 s. Con el 3.1 primero, la mitad de las respuestas llega
// en menos de 1,7 s. Cualquiera se queda a veces casi un minuto en la fila del plan gratuito: por eso
// la carrera de abajo.
const PARA_TEXTO: Modelo[] = [
  { id: 'gemini-3.1-flash-lite', pensar: 'minimal' },
  { id: 'gemini-3.5-flash-lite', pensar: 'minimal' },
  { id: 'gemini-3.6-flash', pensar: 'low' },
];
// La letra a mano la lee mejor el 3.6 Flash (decisión 40); el Flash-Lite queda de respaldo.
const PARA_FOTO: Modelo[] = [
  { id: 'gemini-3.6-flash', pensar: 'low' },
  { id: 'gemini-3.5-flash-lite', pensar: 'minimal' },
];
// Si un modelo no contestó en este tiempo, se le pregunta también al siguiente (sin cancelar al
// primero) y se usa la primera respuesta que llegue.
const ADELANTO_TEXTO = 2_000;
const ADELANTO_FOTO = 10_000;
const ESPERA_POR_MODELO = 15_000;
// Leer una foto toma más que contestar un texto.
const ESPERA_CON_FOTO = 45_000;
const url = (modelo: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;

type RespuestaGemini = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
  };
  error?: { message?: string; status?: string };
};

async function preguntarA(modelo: Modelo, pedido: Pedido, clave: string): Promise<Respuesta> {
  const partes: object[] = [{ text: pedido.texto }];
  if (pedido.imagen) {
    partes.push({ inlineData: { mimeType: pedido.imagen.tipo, data: pedido.imagen.base64 } });
  }
  let r;
  try {
    r = await postJson<RespuestaGemini>(
      url(modelo.id),
      { 'x-goog-api-key': clave },
      {
        systemInstruction: { parts: [{ text: pedido.sistema }] },
        contents: [{ role: 'user', parts: partes }],
        // Tareas sencillas: pensar poco las hace varias veces más rápidas sin perder calidad.
        generationConfig: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: modelo.pensar },
        },
      },
      pedido.imagen ? ESPERA_CON_FOTO : ESPERA_POR_MODELO,
    );
  } catch (e) {
    if (!(e instanceof ErrorIA)) throw e;
    throw new ErrorIA(e.motivo, `${modelo.id}: ${e.detalle ?? ''}`);
  }
  const { message = '', status = '' } = r.cuerpo.error ?? {};
  const detalle = `${modelo.id}: ${r.estado} ${status} ${message}`.trim();
  // El límite gratuito es aparte para cada modelo: si uno se agotó, otro puede responder.
  if (r.estado === 429) throw new ErrorIA('limite', detalle);
  if (r.estado === 401 || r.estado === 403 || /api key/i.test(message)) {
    throw new ErrorIA('clave', detalle);
  }
  if (r.estado >= 500) throw new ErrorIA('ocupado', detalle);
  if (!r.ok) throw new ErrorIA('red', detalle);
  const texto = (r.cuerpo.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  const uso = r.cuerpo.usageMetadata ?? {};
  return {
    texto,
    modelo: modelo.id,
    // Lo que el modelo "piensa" antes de responder también se cobra como salida.
    uso: {
      entrada: uso.promptTokenCount ?? 0,
      salida: (uso.candidatesTokenCount ?? 0) + (uso.thoughtsTokenCount ?? 0),
    },
  };
}

// Arranca el primer intento; si no terminó en `adelanto` ms, o falló, arranca el siguiente sin
// cancelar los anteriores. Gana la primera respuesta. Si todos fallan, o uno falla con un error que
// los demás repetirían (`final`), devuelve los errores en el orden de los intentos.
function carrera<T>(
  intentos: readonly (() => Promise<T>)[],
  adelanto: number,
  final: (error: unknown) => boolean,
): Promise<T> {
  return new Promise((resolver, rechazar) => {
    const errores: unknown[] = [];
    let lanzados = 0;
    let terminada = false;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const terminar = () => {
      terminada = true;
      clearTimeout(reloj);
    };
    const lanzar = () => {
      clearTimeout(reloj);
      if (terminada || lanzados === intentos.length) return;
      const i = lanzados;
      lanzados += 1;
      if (lanzados < intentos.length) reloj = setTimeout(lanzar, adelanto);
      intentos[i]!().then(
        (r) => {
          if (terminada) return;
          terminar();
          resolver(r);
        },
        (e: unknown) => {
          if (terminada) return;
          errores[i] = e;
          const fallaron = errores.filter((x) => x !== undefined).length;
          if (final(e) || fallaron === intentos.length) {
            terminar();
            rechazar(errores.filter((x) => x !== undefined));
          } else if (i === lanzados - 1) {
            lanzar();
          }
        },
      );
    };
    lanzar();
  });
}

const esClave = (e: unknown) => e instanceof ErrorIA && e.motivo === 'clave';

export const gemini: AIProvider = {
  id: 'gemini',
  nombre: 'Gemini (gratis)',
  modelo: PARA_TEXTO[0]!.id,
  // Con la clave del plan gratuito no se paga: cuenta $0, pero el uso se registra igual.
  precio: { entrada: 0, salida: 0 },
  necesitaClave: true,
  async generar(pedido, clave) {
    if (!clave) throw new ErrorIA('sin-clave');
    const modelos = pedido.imagen ? PARA_FOTO : PARA_TEXTO;
    try {
      return await carrera(
        modelos.map((m) => () => preguntarA(m, pedido, clave)),
        pedido.imagen ? ADELANTO_FOTO : ADELANTO_TEXTO,
        esClave,
      );
    } catch (errores) {
      // El aviso que más sirve: la clave mala, después el límite gratuito, si no, el último error.
      const lista = errores as unknown[];
      throw (
        lista.find(esClave) ??
        lista.find((e) => e instanceof ErrorIA && e.motivo === 'limite') ??
        lista[lista.length - 1]
      );
    }
  },
};
