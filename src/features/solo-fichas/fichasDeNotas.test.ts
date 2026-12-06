import { fichasDeNotas, revolver } from './fichasDeNotas';

const notas = [
  { id: 'a1-kitchen', en: 'kitchen', es: 'cocina', example: 'The kitchen is small.' },
  { id: 'a1-door', en: 'door', es: 'puerta', example: null },
];

test('inglés → español usa la ficha de reconocer y muestra el ejemplo con el inglés', () => {
  expect(fichasDeNotas(notas, 'enEs')[0]).toEqual({
    id: 'a1-kitchen:r',
    en: 'kitchen',
    frente: { idioma: 'Inglés', texto: 'kitchen', ejemplo: 'The kitchen is small.' },
    reverso: { idioma: 'Español', texto: 'cocina' },
  });
});

test('español → inglés usa la ficha de producir y deja el inglés atrás', () => {
  const [cocina] = fichasDeNotas(notas, 'esEn');
  expect(cocina?.id).toBe('a1-kitchen:p');
  expect(cocina?.frente.texto).toBe('cocina');
  expect(cocina?.reverso.texto).toBe('kitchen');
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
