import { aprobo, armarPrueba, type NotaPrueba } from './niveles';

const nota = (en: string, es: string, tema: string): NotaPrueba => ({ id: en, en, es, tema });
const notas = [
  nota('hello', 'hola', 'Saludos'),
  nota('hi', 'hola (informal)', 'Saludos'),
  nota('good evening', 'buenas noches (al llegar)', 'Saludos'),
  nota('good night', 'buenas noches (al despedirse)', 'Saludos'),
  nota('goodbye', 'adiós', 'Saludos'),
  nota('please', 'por favor', 'Saludos'),
  nota('thank you', 'gracias', 'Saludos'),
  ...['red:rojo', 'blue:azul', 'green:verde', 'black:negro', 'white:blanco'].map((p) => {
    const [en, es] = p.split(':') as [string, string];
    return nota(en, es, 'Colores');
  }),
];

test('la prueba alterna inglés y español, con 4 opciones distintas y una sola correcta', () => {
  const prueba = armarPrueba(notas, Math.random, 10);
  expect(prueba).toHaveLength(10);
  expect(prueba.filter((p) => p.enIngles)).toHaveLength(5);
  for (const p of prueba) {
    expect(new Set(p.opciones).size).toBe(4);
    expect(p.opciones).toContain(p.correcta);
  }
});

test('las opciones falsas nunca son otra respuesta correcta y salen primero del mismo tema', () => {
  // Pares que significan lo mismo: si una es la correcta, la otra no puede ser opción.
  const gemelas = [
    ['hello', 'hi'],
    ['hola', 'hola (informal)'],
    ['good evening', 'good night'],
    ['buenas noches (al llegar)', 'buenas noches (al despedirse)'],
  ];
  for (let i = 0; i < 200; i += 1) {
    for (const p of armarPrueba(notas)) {
      for (const [a, b] of gemelas) {
        if (p.correcta === a) expect(p.opciones).not.toContain(b);
        if (p.correcta === b) expect(p.opciones).not.toContain(a);
      }
      if (p.correcta === 'rojo') {
        expect(
          p.opciones.every((o) => ['rojo', 'azul', 'verde', 'negro', 'blanco'].includes(o)),
        ).toBe(true);
      }
    }
  }
});

test('se pasa con 8 de cada 10', () => {
  expect([aprobo(16, 20), aprobo(15, 20), aprobo(8, 10), aprobo(0, 0)]).toEqual([
    true,
    false,
    true,
    false,
  ]);
});
