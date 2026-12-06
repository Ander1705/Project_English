import { corregir } from './corregir';

test('la consulta lleva la palabra, su significado y mi oración sin espacios de más', () => {
  expect(corregir.armar({ en: 'tired', es: 'cansado', oracion: '  I am   tired ' })).toBe(
    'Palabra: "tired" (significa "cansado")\nOración del estudiante: "I am tired"',
  );
});

test('la respuesta de prueba cumple el esquema; sin corrección no sirve', () => {
  const entrada = { en: 'tired', es: 'cansado', oracion: 'I am tired' };
  expect(corregir.esquema.safeParse(corregir.simulada(entrada)).success).toBe(true);
  expect(corregir.esquema.safeParse({ bien: false, corregida: '', explicacion: 'x' }).success).toBe(
    false,
  );
});
