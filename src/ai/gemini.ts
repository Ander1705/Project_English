import { ErrorIA, type AIProvider } from './tipos';

// El Flash estable más nuevo con plan gratuito (revisado en la documentación de Google el 2026-12-06).
const MODELO = 'gemini-3.8-flash';
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`;
const ESPERA_MAXIMA = 30_000;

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
  modelo: MODELO,
  // Con la clave del plan gratuito no se paga: cuenta $0, pero el uso se registra igual.
  precio: { entrada: 0, salida: 0 },
  necesitaClave: true,
  async generar(pedido, clave) {
    if (!clave) throw new ErrorIA('sin-clave');
    const partes: object[] = [{ text: pedido.texto }];
    if (pedido.imagen) {
      partes.push({ inlineData: { mimeType: pedido.imagen.tipo, data: pedido.imagen.base64 } });
    }
    // Si la red se queda pegada, no dejar la pantalla esperando para siempre.
    const corte = new AbortController();
    const reloj = setTimeout(() => corte.abort(), ESPERA_MAXIMA);
    let r: Response;
    try {
      r = await fetch(URL, {
        method: 'POST',
        signal: corte.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': clave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: pedido.sistema }] },
          contents: [{ role: 'user', parts: partes }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
    } catch {
      throw new ErrorIA('red');
    } finally {
      clearTimeout(reloj);
    }
    const cuerpo = (await r.json().catch(() => ({}))) as RespuestaGemini;
    if (r.status === 429) throw new ErrorIA('limite');
    if (r.status === 401 || r.status === 403 || /api key/i.test(cuerpo.error?.message ?? '')) {
      throw new ErrorIA('clave');
    }
    if (!r.ok) throw new ErrorIA('red');
    const texto = (cuerpo.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
    const uso = cuerpo.usageMetadata ?? {};
    return {
      texto,
      // Lo que el modelo "piensa" antes de responder también se cobra como salida.
      uso: {
        entrada: uso.promptTokenCount ?? 0,
        salida: (uso.candidatesTokenCount ?? 0) + (uso.thoughtsTokenCount ?? 0),
      },
    };
  },
};
