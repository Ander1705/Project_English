import { leerFoto } from './leerFoto';

test('lo que leyó la IA se limpia; sin ejemplo queda vacío y una palabra sin traducción no sirve', () => {
  const r = leerFoto.esquema.safeParse({
    palabras: [{ en: ' kitchen ', es: 'cocina', ejemplo: null }],
  });
  expect(r.success && r.data.palabras[0]).toEqual({ en: 'kitchen', es: 'cocina', ejemplo: '' });
  expect(leerFoto.esquema.safeParse({ palabras: [{ en: 'kitchen', es: ' ' }] }).success).toBe(
    false,
  );
  expect(leerFoto.esquema.safeParse(leerFoto.simulada()).success).toBe(true);
});
