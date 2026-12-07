import { explicar, notaDe } from './explicar';

test('los espacios de más no cambian la consulta (se reutiliza la guardada)', () => {
  expect(explicar.armar('  How   are you? ')).toBe('Palabra o frase: "How are you?"');
});

test('la respuesta de prueba cumple el esquema', () => {
  expect(explicar.esquema.safeParse(explicar.simulada('about')).success).toBe(true);
});

test('un campo secundario mal no tumba la respuesta; uno principal sí', () => {
  const r = explicar.esquema.safeParse({
    significados: [{ en: 'about', es: 'sobre', tipo: 3, nivel: 'a2', ejemplos: 'ninguno' }],
  });
  expect(r.success && r.data.significados[0]).toEqual({
    en: 'about',
    es: 'sobre',
    tipo: '',
    cuando: '',
    pronuncia: '',
    nivel: 'A2',
    ejemplos: [],
  });
  expect(explicar.esquema.safeParse({ significados: [{ en: 'about' }] }).success).toBe(false);
  expect(explicar.esquema.safeParse({ significados: [] }).success).toBe(true);
});

test('las notas de la ficha llevan cómo suena y cuándo se usa, sin huecos si falta algo', () => {
  const s = explicar.simulada('kitchen').significados[0]!;
  expect(notaDe({ ...s, pronuncia: 'kí-chen', cuando: 'El cuarto donde se cocina.' })).toBe(
    'Se pronuncia "kí-chen". El cuarto donde se cocina.',
  );
  expect(notaDe({ ...s, pronuncia: '', cuando: 'El cuarto donde se cocina.' })).toBe(
    'El cuarto donde se cocina.',
  );
  expect(notaDe({ ...s, pronuncia: 'kí-chen', cuando: '' })).toBe('Se pronuncia "kí-chen".');
});
