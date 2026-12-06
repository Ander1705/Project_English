// Cuánto cuesta una llamada a la IA y si ya se llegó al tope del mes. Sin React ni base de datos.

// Dólares por millón de tokens (un token es más o menos media palabra).
export type Precio = { entrada: number; salida: number };
// Tokens que gastó una llamada: lo que se mandó y lo que respondió.
export type Uso = { entrada: number; salida: number };

export const TASA_COP_POR_DEFECTO = 3200;
export const TOPE_COP_POR_DEFECTO = 2000;

export function costoUsd(uso: Uso, precio: Precio): number {
  return (uso.entrada * precio.entrada + uso.salida * precio.salida) / 1_000_000;
}

export const esGratis = (precio: Precio) => precio.entrada === 0 && precio.salida === 0;

export type EstadoTope = 'libre' | 'aviso' | 'bloqueado';

// Al 80 % avisa; al 100 % bloquea la IA de pago hasta el mes siguiente o hasta subir el tope.
export function estadoTope(gastadoCop: number, topeCop: number): EstadoTope {
  if (gastadoCop >= topeCop) return 'bloqueado';
  return gastadoCop >= topeCop * 0.8 ? 'aviso' : 'libre';
}

// Una consulta normal de la app: unos 800 tokens de ida y 400 de vuelta (contando lo que piensa).
export const USO_TIPICO: Uso = { entrada: 800, salida: 400 };

// Cuántas consultas normales caben en el tope del mes. Sirve para entender qué compran los pesos.
export function consultasPorTope(topeCop: number, tasaCop: number, precio: Precio): number {
  const copPorConsulta = costoUsd(USO_TIPICO, precio) * tasaCop;
  return copPorConsulta > 0 ? Math.floor(topeCop / copPorConsulta) : Infinity;
}

// "1.234" al estilo colombiano: punto de miles, sin decimales.
export function miles(valor: number): string {
  const entero = String(Math.round(valor));
  let conPuntos = '';
  for (let i = 0; i < entero.length; i += 1) {
    if (i > 0 && (entero.length - i) % 3 === 0) conPuntos += '.';
    conPuntos += entero[i];
  }
  return conPuntos;
}

export const formatoCop = (valor: number) => `$${miles(valor)}`;

// Lo que escribo en Ajustes, al estilo colombiano: "2.000" → 2000, "3200,5" → 3200,5.
// NaN si no es un número o está vacío (vacío no es 0: un tope de 0 bloquearía la IA de pago).
export function aNumero(valor: string): number {
  return valor.trim() === '' ? NaN : Number(valor.replace(/\./g, '').replace(',', '.'));
}
