import { postJson } from './http';
import { ErrorIA, type AIProvider } from './tipos';

// El modelo pequeño y rápido de Claude. El SDK oficial no funciona en React Native, por eso se
// llama a la API directamente con fetch.
const MODELO = 'claude-haiku-5-5';
const URL = 'https://api.anthropic.com/v1/messages';
const VERSION_API = '2026-10-21';

type RespuestaClaude = {
  content?: { type: string; text?: string }[];
  usage?: { input_tokens?: number; output_tokens?: number };
  error?: { type?: string; message?: string };
};

export const claude: AIProvider = {
  id: 'claude',
  nombre: 'Claude (de pago)',
  modelo: MODELO,
  // Dólares por millón de tokens para mensajes de menos de 100.000 tokens (los nuestros son de
  // unos cientos). Revisado el 2026-12-06.
  precio: { entrada: 0.1, salida: 0.5 },
  necesitaClave: true,
  async generar(pedido, clave) {
    if (!clave) throw new ErrorIA('sin-clave');
    const contenido: object[] = [];
    if (pedido.imagen) {
      contenido.push({
        type: 'image',
        source: { type: 'base64', media_type: pedido.imagen.tipo, data: pedido.imagen.base64 },
      });
    }
    contenido.push({ type: 'text', text: pedido.texto });
    const r = await postJson<RespuestaClaude>(
      URL,
      { 'x-api-key': clave, 'anthropic-version': VERSION_API },
      {
        model: MODELO,
        // Las respuestas son JSON cortos; este máximo solo evita que una se corte a la mitad.
        max_tokens: 4000,
        system: pedido.sistema,
        messages: [{ role: 'user', content: contenido }],
        // Tareas sencillas: que piense poco, así responde rápido y gasta menos.
        output_config: { effort: 'low' },
      },
      // Leer una foto toma más que contestar un texto.
      pedido.imagen ? 45_000 : undefined,
    );
    const { type = '', message = '' } = r.cuerpo.error ?? {};
    const detalle = `${r.estado} ${type} ${message}`.trim();
    if (r.estado === 401 || r.estado === 403) throw new ErrorIA('clave', detalle);
    if (/credit balance/i.test(message)) throw new ErrorIA('saldo', detalle);
    // 429: demasiadas consultas seguidas. 529 y 5xx: los servidores están saturados.
    if (r.estado === 429 || r.estado >= 500) throw new ErrorIA('ocupado', detalle);
    if (!r.ok) throw new ErrorIA('red', detalle);
    const texto = (r.cuerpo.content ?? [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text ?? '')
      .join('');
    // output_tokens ya incluye lo que el modelo pensó antes de responder.
    return {
      texto,
      uso: {
        entrada: r.cuerpo.usage?.input_tokens ?? 0,
        salida: r.cuerpo.usage?.output_tokens ?? 0,
      },
    };
  },
};
