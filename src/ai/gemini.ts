import { postJson } from './http';
import { ErrorIA, type AIProvider } from './tipos';

// El Flash estable más nuevo con plan gratuito, y de respaldo el Flash-Lite (más liviano), por si
// el primero no está disponible o está saturado. Revisado en la documentación de Google el 2026-12-06.
const MODELOS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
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
      const r = await postJson<RespuestaGemini>(
        url(modelo),
        { 'x-goog-api-key': clave },
        {
          systemInstruction: { parts: [{ text: pedido.sistema }] },
          contents: [{ role: 'user', parts: partes }],
          generationConfig: { responseMimeType: 'application/json' },
        },
      );
      const { message = '', status = '' } = r.cuerpo.error ?? {};
      const detalle = `${modelo}: ${r.estado} ${status} ${message}`.trim();
      if (r.estado === 429) throw new ErrorIA('limite', detalle);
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
