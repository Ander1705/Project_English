import { colores, type Paleta } from './tokens';

// Contraste WCAG entre dos colores #RRGGBB (1 a 21).
function contraste(a: string, b: string) {
  const luz = (hex: string) => {
    const canal = (i: number) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
  };
  const [claro, oscuro] = [luz(a), luz(b)].sort((x, y) => y - x) as [number, number];
  return (claro + 0.05) / (oscuro + 0.05);
}

const fondos: (keyof Paleta)[] = ['fondo', 'superficie', 'ficha'];
const parejas: [keyof Paleta, keyof Paleta][] = [
  // Todo color de texto se lee sobre cualquiera de los tres fondos.
  ...(['texto', 'textoSuave', 'acento', 'otraVez', 'dificil', 'facil'] as const).flatMap((frente) =>
    fondos.map((fondo): [keyof Paleta, keyof Paleta] => [frente, fondo]),
  ),
  ['texto', 'acentoSuave'],
  ['acento', 'acentoSuave'],
  ['sobreAcento', 'acento'],
  ['sobreCalificacion', 'otraVez'],
  ['sobreCalificacion', 'dificil'],
  ['sobreCalificacion', 'bien'],
  ['sobreCalificacion', 'facil'],
];

test('el ejemplo de la norma WCAG da 21 (negro sobre blanco)', () => {
  expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
});

describe.each(['claro', 'oscuro'] as const)('modo %s', (modo) => {
  test.each(parejas)('%s sobre %s se lee (contraste 4.5 o más)', (frente, fondo) => {
    expect(contraste(colores[modo][frente], colores[modo][fondo])).toBeGreaterThanOrEqual(4.5);
  });
});
