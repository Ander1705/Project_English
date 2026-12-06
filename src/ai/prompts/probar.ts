import { z } from 'zod';

import type { FuncionIA } from '../tipos';

// "Probar conexión" en Ajustes: la llamada más pequeña posible, solo para saber si la clave sirve.
export const probar: FuncionIA<void, { ok: true }> = {
  id: 'probar',
  version: 1,
  sistema: 'Responde solo con JSON válido, sin texto adicional.',
  armar: () => 'Responde exactamente: {"ok": true}',
  esquema: z.object({ ok: z.literal(true) }),
  cachear: false,
  simulada: () => ({ ok: true }),
};
