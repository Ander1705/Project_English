import type { AIProvider } from './tipos';

// Responde con datos falsos pero realistas, sin internet y sin gastar: sirve para probar las
// pantallas y para las pruebas automáticas.
export const simulado: AIProvider = {
  id: 'simulado',
  nombre: 'Simulado (para probar)',
  modelo: 'simulado',
  precio: { entrada: 0, salida: 0 },
  necesitaClave: false,
  async generar(pedido) {
    // Una pausa corta, como una IA de verdad: así se ve el estado de "pensando".
    await new Promise((listo) => setTimeout(listo, 500));
    const texto = JSON.stringify(pedido.simulada);
    // Unos 4 caracteres por token, como cuentan los modelos de verdad.
    const tokens = (s: string) => Math.ceil(s.length / 4);
    return {
      texto,
      uso: { entrada: tokens(pedido.sistema + pedido.texto), salida: tokens(texto) },
    };
  },
};
