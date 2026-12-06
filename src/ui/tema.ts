import { useColorScheme } from 'react-native';

import { colores, sombras } from './tokens';

// shortcut: sigue el tema del sistema; en la Fase 4 Ajustes podrá forzar claro u oscuro.
export function useTema() {
  const oscuro = useColorScheme() === 'dark';
  return {
    oscuro,
    c: oscuro ? colores.oscuro : colores.claro,
    sombra: oscuro ? sombras.oscuro : sombras.claro,
  };
}
