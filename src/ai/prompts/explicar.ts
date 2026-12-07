import { z } from 'zod';

import { NIVELES } from '../../data/notas';
import type { FuncionIA } from '../tipos';

// Los campos secundarios tienen un valor de reserva: si la IA se equivoca en uno, no se pierde todo.
const significado = z.object({
  en: z.string().trim().min(1),
  es: z.string().trim().min(1),
  tipo: z.string().catch(''),
  cuando: z.string().catch(''),
  pronuncia: z.string().trim().catch(''),
  nivel: z
    .preprocess((v) => (typeof v === 'string' ? v.trim().toUpperCase() : v), z.enum(NIVELES))
    .catch('A1'),
  ejemplos: z.array(z.object({ en: z.string(), es: z.string() })).catch([]),
});

const esquema = z.object({ significados: z.array(significado) });

export type Explicacion = z.infer<typeof esquema>;
export type Significado = Explicacion['significados'][number];

// El diccionario de Buscar: todos los significados de una palabra o frase según el contexto.
// Más adelante, "Autocompletar ficha" y "Agregar con un solo idioma" usan esta misma llamada.
export const explicar: FuncionIA<string, Explicacion> = {
  id: 'explicar',
  // 3: los modelos rápidos daban solo 2 significados; ahora se piden los comunes, también en frases.
  // 4: cada significado trae cómo se pronuncia.
  version: 4,
  sistema: `Eres un diccionario inglés-español para un hispanohablante de Colombia que está empezando a aprender inglés (nivel A1).
Te doy una palabra o frase en inglés o en español. Responde solo con JSON válido, sin texto adicional, con esta forma:
{"significados":[{"en":"","es":"","tipo":"","cuando":"","pronuncia":"","nivel":"A1","ejemplos":[{"en":"","es":""}]}]}
Reglas:
- Da todos los significados comunes que un estudiante se va a encontrar, del más usado al menos usado: normalmente entre 3 y 6 si la palabra tiene varios usos, incluidos los de frases muy usadas (por ejemplo, "What about you?"). Si solo tiene uno, da uno. Máximo 6. Si te doy una palabra en español, da las palabras o frases en inglés que se usan para decirla.
- en: la palabra o frase en inglés, bien escrita (si es una oración, con mayúscula y signos). es: la traducción corta, como se dice en Colombia.
- tipo: en español y en una palabra: verbo, sustantivo, adjetivo, adverbio, preposición, pronombre, expresión o frase.
- cuando: una frase corta y sencilla en español que explica cuándo se usa ese significado.
- pronuncia: cómo suena el inglés (en), escrito como lo leería alguien que habla español, separado en sílabas con guiones y con tilde en la sílaba fuerte. Ejemplos: kitchen → kí-chen, about → a-báut, How are you? → jáu ar iú.
- nivel: el nivel CEFR de ese significado: A1, A2, B1, B2, C1 o C2.
- ejemplos: 1 o 2 oraciones cortas y fáciles en inglés, con su traducción al español.
- Si el texto no es una palabra o frase real en inglés ni en español, responde {"significados":[]}.`,
  // Los espacios de más no cambian el significado: así se reutiliza la respuesta guardada.
  armar: (texto) => `Palabra o frase: "${texto.trim().replace(/\s+/g, ' ')}"`,
  esquema,
  cachear: true,
  simulada: (texto) => ({
    significados: [
      {
        en: texto,
        es: `(de prueba) significado de "${texto}"`,
        tipo: 'expresión',
        cuando: 'Respuesta de prueba. Elige Gemini o Claude en Ajustes para ver la de verdad.',
        pronuncia: 'prú-eba',
        nivel: 'A1',
        ejemplos: [{ en: `I like "${texto}".`, es: `Me gusta "${texto}".` }],
      },
    ],
  }),
};

// Lo que va en las notas de la ficha al guardarla: cómo suena y cuándo se usa.
export const notaDe = (s: Significado) =>
  [s.pronuncia && `Se pronuncia "${s.pronuncia}".`, s.cuando].filter(Boolean).join(' ');
