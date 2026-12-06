import { z } from 'zod';

import { palabras } from '../../domain/texto';
import type { FuncionIA } from '../tipos';

const lectura = z.object({ en: z.string().trim().min(1), es: z.string().trim().min(1) });

const esquema = z.object({
  palabras: z.array(
    lectura.extend({
      ejemplo: z.string().trim().catch(''),
      // Lo que dice la hoja tal cual, con mis errores.
      escrito: z.string().trim().catch(''),
      // Si no lo dice, se pregunta: mejor preguntar de más que guardar una palabra mal leída.
      seguro: z.boolean().catch(false),
      opciones: z.array(lectura).catch([]),
    }),
  ),
});

export type Leidas = z.infer<typeof esquema>;
export type Lectura = z.infer<typeof lectura>;

// Foto del cuaderno: la IA lee mi letra y propone las palabras como fichas (yo elijo cuáles guardo).
// La foto va aparte, en el pedido; el texto solo da la instrucción.
export const leerFoto: FuncionIA<void, Leidas> = {
  id: 'leer-foto',
  version: 2,
  sistema: `Lees fotos del cuaderno de un estudiante de inglés que habla español (Colombia) y está en nivel A1.
Encuentra las palabras y frases en inglés que el estudiante anotó para aprender, tengan o no la traducción escrita.
Para cada una da:
- en: la palabra o frase en inglés bien escrita.
- escrito: solo la palabra o frase en inglés tal como está escrita en la hoja, letra por letra, aunque tenga errores (sin la traducción).
- seguro: true solo si la letra se lee claramente y lo escrito es correcto en inglés; false si dudas de alguna letra o si el estudiante la escribió mal.
- opciones: si seguro es false y la palabra podría ser otra, hasta 3 palabras o frases distintas de en que podrían estar escritas, con su traducción; si no, [].
- es: la traducción que escribió el estudiante, si está; si no, la traducción corta al español de Colombia.
- ejemplo: si junto a la palabra hay una oración de ejemplo en inglés, cópiala bien escrita; si no, "".
Ignora fechas, títulos, números de página, tachones y lo que esté solo en español.
Responde solo con JSON válido, sin texto adicional, con esta forma:
{"palabras":[{"en":"","escrito":"","seguro":true,"opciones":[{"en":"","es":""}],"es":"","ejemplo":""}]}
Si la foto no se lee o no tiene nada en inglés, responde {"palabras":[]}.`,
  armar: () => 'Lee la foto del cuaderno y dame las palabras.',
  esquema,
  // Con foto pedir nunca guarda en caché.
  cachear: false,
  simulada: () => ({
    palabras: [
      {
        en: 'kitchen',
        es: 'cocina',
        ejemplo: 'The kitchen is small.',
        escrito: 'kitchen',
        seguro: true,
        opciones: [],
      },
      {
        en: 'chicken',
        es: 'pollo',
        ejemplo: '',
        escrito: 'chiken',
        seguro: false,
        opciones: [{ en: 'kitchen', es: 'cocina' }],
      },
    ],
  }),
};

const plano = (texto: string) => ` ${palabras(texto).join(' ')} `;
const igual = (a: string, b: string) => plano(a) === plano(b);

// Las lecturas posibles de una palabra (la más probable primero, sin repetir) y si hay que
// preguntarme antes de guardarla: la IA dudó, o lo que escribí no es lo que ella propone.
export function revisarLectura(p: Leidas['palabras'][number]): {
  opciones: Lectura[];
  duda: boolean;
} {
  const opciones: Lectura[] = [];
  for (const o of [{ en: p.en, es: p.es }, ...p.opciones]) {
    if (!opciones.some((x) => igual(x.en, o.en))) opciones.push(o);
  }
  return { opciones, duda: !p.seguro || escritoDistinto(p.escrito, p.en) || opciones.length > 1 };
}

// Lo que escribí no es la palabra que se guarda (un error de ortografía, o elegí otra opción).
// Contiene y no igual: a veces la IA copia también la traducción ("kitchen - cocina").
export function escritoDistinto(escrito: string, en: string): boolean {
  return escrito !== '' && !plano(escrito).includes(plano(en));
}
