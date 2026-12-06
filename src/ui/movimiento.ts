import { useSyncExternalStore } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import type { Movimiento } from '@/data/ajustes';

// "Reducir movimiento" de Ajustes, para toda la app. Es un valor suelto con aviso a quien lo use:
// para uno solo no hace falta una librería de estado.
let reducidoEnApp = false;
const oyentes = new Set<() => void>();
const suscribir = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};

export function aplicarMovimiento(movimiento: Movimiento): void {
  reducidoEnApp = movimiento === 'reducido';
  oyentes.forEach((oyente) => oyente());
}

// Lo que elegí en Ajustes (la raíz de la app se lo pasa a Reanimated).
export const useReducidoEnApp = () => useSyncExternalStore(suscribir, () => reducidoEnApp);

// Menos movimiento si lo pedí en Ajustes o en el celular.
export function useMovimientoReducido(): boolean {
  const enApp = useReducidoEnApp();
  const enCelular = useReducedMotion();
  return enApp || enCelular;
}
