import { z } from 'zod';

import type { FuncionIA } from '../tipos';

export type EntradaFrases = { en: string; es: string; conocidas: string[] };

const esquema = z.object({
  frases: z.array(z.object({ en: z.string().trim().min(1), es: z.string().catch('') })).min(1),
});

export type Frases = z.infer<typeof esquema>;

// Etapa 4 de la escalera: frases nuevas para completar, hechas solo con palabras que ya estudié.
// Así no me aprendo de memoria una sola frase, y sirve también para palabras sin ejemplo.
export const frases: FuncionIA<EntradaFrases, Frases> = {
  id: 'frases',
  version: 1,
  sistema: `Escribes oraciones cortas en inglés para un estudiante que habla español (Colombia) y está empezando (nivel A1).
Te doy una palabra objetivo con su significado y las palabras que el estudiante ya conoce.
Escribe 3 oraciones distintas, de 4 a 10 palabras cada una, que usen la palabra objetivo escrita exactamente igual y con ese significado.
Usa solo palabras de la lista y palabras muy básicas (I, you, he, she, it, we, they, the, a, my, your, is, am, are, in, on, at, and, to, have, like, do, don't).
Las oraciones deben ser naturales y de la vida diaria. Da la traducción de cada una al español de Colombia.
Responde solo con JSON válido, sin texto adicional, con esta forma:
{"frases":[{"en":"","es":""}]}`,
  armar: ({ en, es, conocidas }) =>
    `Palabra objetivo: "${en}" (significa "${es}")\nPalabras que ya conoce: ${conocidas.join(', ') || '(casi ninguna todavía)'}`,
  esquema,
  // Cada sesión pide frases nuevas: la idea es que cambien y que usen lo último que aprendí.
  cachear: false,
  simulada: ({ en, es }) => ({
    frases: [{ en: `This is my ${en}.`, es: `(de prueba) Este es mi ${es}.` }],
  }),
};
