import { explicar } from './explicar';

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
    nivel: 'A2',
    ejemplos: [],
  });
  expect(explicar.esquema.safeParse({ significados: [{ en: 'about' }] }).success).toBe(false);
  expect(explicar.esquema.safeParse({ significados: [] }).success).toBe(true);
});
