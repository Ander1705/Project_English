import { revolver } from '@/domain/azar';

import { fichasDeNotas, porDominio } from './fichasDeNotas';

const notas = [
  {
    id: 'a1-kitchen',
    en: 'kitchen',
    es: 'cocina',
    example: 'The kitchen is small.',
    estabilidadR: 30,
    estabilidadP: 2,
  },
  { id: 'a1-door', en: 'door', es: 'puerta', example: null, estabilidadR: 0, estabilidadP: 0 },
];

test('inglés → español usa la ficha de reconocer y muestra el ejemplo con el inglés', () => {
  expect(fichasDeNotas(notas, 'enEs')[0]).toEqual({
    id: 'a1-kitchen:r',
    en: 'kitchen',
    estabilidad: 30,
    frente: { idioma: 'Inglés', texto: 'kitchen', ejemplo: 'The kitchen is small.' },
    reverso: { idioma: 'Español', texto: 'cocina' },
  });
});

test('español → inglés usa la ficha de producir y deja el inglés atrás', () => {
  const [cocina] = fichasDeNotas(notas, 'esEn');
  expect(cocina?.id).toBe('a1-kitchen:p');
  expect(cocina?.frente.texto).toBe('cocina');
  expect(cocina?.reverso.texto).toBe('kitchen');
  // El orden mira la ficha que se muestra: la de producir de kitchen aún cuesta.
  expect(cocina?.estabilidad).toBe(2);
});

test('mezclado sortea cada palabra', () => {
  const sorteo = [0.2, 0.8];
  const fichas = fichasDeNotas(notas, 'mezclado', () => sorteo.shift()!);
  expect(fichas.map((f) => f.id)).toEqual(['a1-kitchen:p', 'a1-door:r']);
});

test('revolver cambia el orden sin perder ni repetir fichas', () => {
  const numeros = [1, 2, 3, 4, 5];
  // Con este azar fijo, cada paso cambia la última con la primera.
  expect(revolver(numeros, () => 0)).toEqual([2, 3, 4, 5, 1]);
  expect(numeros).toEqual([1, 2, 3, 4, 5]);
  expect([...revolver(numeros)].sort()).toEqual(numeros);
});

test('porDominio cambia el orden cada vez y deja casi siempre al final las que dominas', () => {
  const fichas = [
    { id: 'dominada', estabilidad: 60 },
    { id: 'nueva', estabilidad: 0 },
    { id: 'cuesta', estabilidad: 1 },
  ];
  // Mismo sorteo para todas: gana la que menos domino.
  expect(porDominio(fichas, () => 0.5).map((f) => f.id)).toEqual(['nueva', 'cuesta', 'dominada']);
  // Sin perder ni repetir, y sin tocar la lista original.
  expect([...porDominio(fichas)].map((f) => f.id).sort()).toEqual(['cuesta', 'dominada', 'nueva']);
  expect(fichas[0]!.id).toBe('dominada');
  // Con azar de verdad: la dominada casi nunca sale primero, pero a veces sí.
  let primeraDominada = 0;
  for (let i = 0; i < 2000; i += 1) {
    if (porDominio(fichas)[0]!.id === 'dominada') primeraDominada += 1;
  }
  expect(primeraDominada).toBeGreaterThan(0);
  expect(primeraDominada).toBeLessThan(300);
});
