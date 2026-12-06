import { z } from 'zod';

import type { FuncionIA } from '../tipos';

export type EntradaCorregir = { en: string; es: string; oracion: string };

const esquema = z.object({
  bien: z.boolean(),
  corregida: z.string().trim().min(1),
  explicacion: z.string().trim().min(1),
});

export type Correccion = z.infer<typeof esquema>;

// Etapa 5 de la escalera: escribo mi propia oración con la palabra y la IA me la corrige.
export const corregir: FuncionIA<EntradaCorregir, Correccion> = {
  id: 'corregir',
  version: 1,
  sistema: `Eres un profesor de inglés paciente. Tu estudiante habla español (Colombia) y está empezando (nivel A1).
Te doy una palabra en inglés, lo que significa y una oración en inglés que escribió el estudiante usando esa palabra.
Revisa la gramática, la ortografía y que la palabra esté bien usada con ese significado.
Responde solo con JSON válido, sin texto adicional, con esta forma:
{"bien":true,"corregida":"","explicacion":""}
Reglas:
- bien: true si la oración es correcta y natural. No cuentes como error que falte la mayúscula inicial o el punto final.
- corregida: la oración corregida, cambiando lo mínimo. Si está bien, escríbela igual (con mayúscula y punto).
- explicacion: en español sencillo, máximo 2 frases cortas, sin palabras técnicas difíciles. Si está mal, di cuál fue el error y por qué. Si está bien, felicita en una frase corta.`,
  armar: ({ en, es, oracion }) =>
    `Palabra: "${en}" (significa "${es}")\nOración del estudiante: "${oracion.trim().replace(/\s+/g, ' ')}"`,
  esquema,
  // La misma oración recibe la misma corrección: si la vuelvo a escribir igual, no se gasta.
  cachear: true,
  simulada: ({ oracion }) => ({
    bien: true,
    corregida: oracion.trim(),
    explicacion: '(de prueba) Elige Gemini o Claude en Ajustes para que la IA revise de verdad.',
  }),
};
