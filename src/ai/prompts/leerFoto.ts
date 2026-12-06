import { z } from 'zod';

import type { FuncionIA } from '../tipos';

const esquema = z.object({
  palabras: z.array(
    z.object({
      en: z.string().trim().min(1),
      es: z.string().trim().min(1),
      ejemplo: z.string().trim().catch(''),
    }),
  ),
});

export type Leidas = z.infer<typeof esquema>;

// Foto del cuaderno: la IA lee mi letra y propone las palabras como fichas (yo elijo cuáles guardo).
// La foto va aparte, en el pedido; el texto solo da la instrucción.
export const leerFoto: FuncionIA<void, Leidas> = {
  id: 'leer-foto',
  version: 1,
  sistema: `Lees fotos del cuaderno de un estudiante de inglés que habla español (Colombia) y está en nivel A1.
Encuentra las palabras y frases en inglés que el estudiante anotó para aprender, tengan o no la traducción escrita.
Para cada una da:
- en: la palabra o frase en inglés, bien escrita (corrige errores de ortografía claros).
- es: la traducción que escribió el estudiante, si está; si no, la traducción corta al español de Colombia.
- ejemplo: si junto a la palabra hay una oración de ejemplo en inglés, cópiala bien escrita; si no, "".
Ignora fechas, títulos, números de página, tachones y lo que esté solo en español.
Responde solo con JSON válido, sin texto adicional, con esta forma:
{"palabras":[{"en":"","es":"","ejemplo":""}]}
Si la foto no se lee o no tiene nada en inglés, responde {"palabras":[]}.`,
  armar: () => 'Lee la foto del cuaderno y dame las palabras.',
  esquema,
  // Con foto pedir nunca guarda en caché.
  cachear: false,
  simulada: () => ({
    palabras: [
      { en: 'kitchen', es: 'cocina', ejemplo: 'The kitchen is small.' },
      { en: 'get up', es: 'levantarse', ejemplo: '' },
    ],
  }),
};
