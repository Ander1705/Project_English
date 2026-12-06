import { Appearance, useColorScheme } from 'react-native';

import type { Tema } from '@/data/ajustes';

import { colores, sombras } from './tokens';

// Sigue el tema del celular, salvo que en Ajustes elija claro u oscuro: aplicarTema cambia el de
// toda la app y useColorScheme avisa a cada pantalla.
export function useTema() {
  const oscuro = useColorScheme() === 'dark';
  return {
    oscuro,
    c: oscuro ? colores.oscuro : colores.claro,
    sombra: oscuro ? sombras.oscuro : sombras.claro,
  };
}

export function aplicarTema(tema: Tema): void {
  Appearance.setColorScheme(
    tema === 'claro' ? 'light' : tema === 'oscuro' ? 'dark' : 'unspecified',
  );
}
