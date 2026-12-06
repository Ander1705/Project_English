import { postJson } from './http';
import { ErrorIA, type AIProvider } from './tipos';

// Medido con el plan gratuito el 2026-12-06, pensando poco: 3.6 Flash responde en 2-3 s con los
// mejores significados y Flash-Lite en 1-2 s. El 3.8 Flash tardaba más de 2 minutos: no se usa.
// Si el primero falla, está saturado o no responde a tiempo, contesta el segundo.
const MODELOS = ['gemini-3.6-flash', 'gemini-3.5-flash-lite'];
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

export const gemini: AIProvider = {
  id: 'gemini',
  nombre: 'Gemini (gratis)',
  modelo: MODELOS[0]!,
  // Con la clave del plan gratuito no se paga: cuenta $0, pero el uso se registra igual.
  precio: { entrada: 0, salida: 0 },
  necesitaClave: true,
  async generar(pedido, clave) {
    if (!clave) throw new ErrorIA('sin-clave');
    const partes: object[] = [{ text: pedido.texto }];
    if (pedido.imagen) {
      partes.push({ inlineData: { mimeType: pedido.imagen.tipo, data: pedido.imagen.base64 } });
    }
    let error = new ErrorIA('red');
    for (const modelo of MODELOS) {
      let r;
      try {
        r = await postJson<RespuestaGemini>(
          url(modelo),
          { 'x-goog-api-key': clave },
          {
            systemInstruction: { parts: [{ text: pedido.sistema }] },
            contents: [{ role: 'user', parts: partes }],
            // Tareas sencillas: pensar poco las hace 3 veces más rápidas sin perder calidad.
            generationConfig: {
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingLevel: 'low' },
            },
          },
          pedido.imagen ? ESPERA_CON_FOTO : ESPERA_POR_MODELO,
        );
      } catch (e) {
        // Red caída o sin respuesta a tiempo: probar el siguiente modelo.
        if (!(e instanceof ErrorIA)) throw e;
        error = new ErrorIA(e.motivo, `${modelo}: ${e.detalle ?? ''}`);
        continue;
      }
      const { message = '', status = '' } = r.cuerpo.error ?? {};
      const detalle = `${modelo}: ${r.estado} ${status} ${message}`.trim();
      // El límite gratuito es aparte para cada modelo: si uno se agotó, el otro puede responder.
      if (r.estado === 429) {
        error = new ErrorIA('limite', detalle);
        continue;
      }
      if (r.estado === 401 || r.estado === 403 || /api key/i.test(message)) {
        throw new ErrorIA('clave', detalle);
      }
      // Modelo que no existe para esta clave (404) o servidor saturado (5xx): probar el siguiente.
      if (r.estado === 404 || r.estado >= 500) {
        error = new ErrorIA(r.estado >= 500 ? 'ocupado' : 'red', detalle);
        continue;
      }
      if (!r.ok) throw new ErrorIA('red', detalle);
      const texto = (r.cuerpo.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? '')
        .join('');
      const uso = r.cuerpo.usageMetadata ?? {};
      return {
        texto,
        modelo,
        // Lo que el modelo "piensa" antes de responder también se cobra como salida.
        uso: {
          entrada: uso.promptTokenCount ?? 0,
          salida: (uso.candidatesTokenCount ?? 0) + (uso.thoughtsTokenCount ?? 0),
        },
      };
    }
    throw error;
  },
};
