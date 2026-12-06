import { escritoDistinto, leerFoto, revisarLectura } from './leerFoto';

const leida = (cambios: object) => ({
  en: 'kitchen',
  es: 'cocina',
  ejemplo: '',
  escrito: 'kitchen',
  seguro: true,
  opciones: [],
  ...cambios,
});

test('lo que leyó la IA se limpia; si no dice si está segura, se pregunta', () => {
  const r = leerFoto.esquema.safeParse({
    palabras: [{ en: ' kitchen ', es: 'cocina', ejemplo: null }],
  });
  expect(r.success && r.data.palabras[0]).toEqual(
    leida({ escrito: '', seguro: false, opciones: [] }),
  );
  expect(leerFoto.esquema.safeParse({ palabras: [{ en: 'kitchen', es: ' ' }] }).success).toBe(
    false,
  );
  expect(leerFoto.esquema.safeParse(leerFoto.simulada()).success).toBe(true);
});

test('pregunta si la IA duda, si corrigió lo que escribí o si hay otras lecturas', () => {
  expect(revisarLectura(leida({})).duda).toBe(false);
  // Copió también la traducción: no es una corrección.
  expect(revisarLectura(leida({ escrito: 'kitchen - cocina' })).duda).toBe(false);
  expect(revisarLectura(leida({ escrito: 'How old are you', en: 'How old are you?' })).duda).toBe(
    false,
  );
  expect(revisarLectura(leida({ seguro: false })).duda).toBe(true);
  expect(revisarLectura(leida({ escrito: 'kichen' })).duda).toBe(true);
  const dudosa = revisarLectura(
    leida({
      en: 'house',
      es: 'casa',
      escrito: 'hourse',
      seguro: false,
      opciones: [
        { en: 'horse', es: 'caballo' },
        { en: 'House', es: 'casa' },
      ],
    }),
  );
  expect(dudosa).toEqual({
    duda: true,
    opciones: [
      { en: 'house', es: 'casa' },
      { en: 'horse', es: 'caballo' },
    ],
  });
  expect(escritoDistinto('', 'kitchen')).toBe(false);
});
