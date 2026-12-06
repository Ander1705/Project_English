import type { z } from 'zod';

import type { Precio, Uso } from '../domain/cost';

export type IdProveedor = 'gemini' | 'claude' | 'simulado';

// Lo que se le manda a un proveedor: las instrucciones fijas, el texto armado y, si hay, una foto.
export type Pedido = {
  sistema: string;
  texto: string;
  imagen?: { base64: string; tipo: 'image/jpeg' | 'image/png' };
  // Solo la usa el proveedor simulado: la respuesta falsa que debe devolver.
  simulada: unknown;
};

// modelo: solo si respondió uno distinto al de siempre (el de respaldo cuando el principal falla).
export type Respuesta = { texto: string; uso: Uso; modelo?: string };

// Cada proveedor (Gemini, Claude, el simulado) es un objeto con esta forma.
// Agregar otro es un archivo nuevo que cumpla esto, y nada más.
export type AIProvider = {
  id: IdProveedor;
  nombre: string;
  modelo: string;
  // Dólares por millón de tokens. El plan gratuito de Gemini cuenta 0 (pero el uso se registra).
  precio: Precio;
  necesitaClave: boolean;
  generar(pedido: Pedido, clave: string | null): Promise<Respuesta>;
};

// Una función de IA ("probar", "explicar"…): su prompt con versión, cómo se arma el pedido,
// qué forma debe tener la respuesta y qué respondería el proveedor simulado.
export type FuncionIA<E, S> = {
  id: string;
  // Súbela al cambiar el prompt: las respuestas guardadas de la versión vieja ya no se usan.
  version: number;
  sistema: string;
  armar(entrada: E): string;
  esquema: z.ZodType<S>;
  cachear: boolean;
  simulada(entrada: E): S;
};

export type MotivoError =
  | 'sin-clave'
  | 'clave'
  | 'saldo'
  | 'limite'
  | 'ocupado'
  | 'tope'
  | 'sin-internet'
  | 'respuesta'
  | 'red';

export class ErrorIA extends Error {
  // detalle: lo que respondió el servidor ("404 NOT_FOUND: …"). Solo se muestra pequeño en
  // Ajustes › Probar conexión, para poder averiguar qué pasó.
  constructor(
    readonly motivo: MotivoError,
    readonly detalle?: string,
  ) {
    super(MENSAJES[motivo]);
  }
}

// Lo que ve el usuario. Nunca un error técnico.
export const MENSAJES: Record<MotivoError, string> = {
  'sin-clave': 'Configura tu clave en Ajustes para activar esto.',
  clave: 'La clave no funciona. Revísala en Ajustes.',
  saldo: 'Tu cuenta de la IA no tiene saldo. Recárgala en la página del proveedor.',
  limite: 'Llegaste al límite gratuito. Espera un minuto; si sigue igual, mañana se renueva.',
  ocupado: 'La IA está muy ocupada en este momento. Intenta en un minuto.',
  tope: 'Llegaste al tope de gasto de este mes. Puedes subirlo en Ajustes.',
  'sin-internet': 'Sin internet no hay IA. Lo demás de la app sigue funcionando.',
  respuesta: 'La IA respondió algo que no se entiende. Intenta otra vez.',
  red: 'No se pudo conectar con la IA. Intenta otra vez.',
};
