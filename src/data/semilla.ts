import { crearFichasFaltantes, guardarAjuste, leerAjuste, type Db } from './database';
import type { Nivel } from './notas';

// Una palabra del mazo: [inglés, español, ejemplo opcional].
export type EntradaMazo = readonly [en: string, es: string, ejemplo?: string];
export type TemaMazo = {
  tema: string;
  // Versión del mazo en que entró este bloque (1 si no se dice). Al subir la versión solo se
  // siembran los bloques nuevos: así no vuelven las palabras base que el usuario borró.
  desde?: number;
  palabras: readonly EntradaMazo[];
};

// Id fija a partir del inglés: si el mazo se actualiza, la misma palabra no se duplica.
export function idDelMazo(en: string, nivel: Nivel = 'A1'): string {
  return (
    `${nivel.toLowerCase()}-` +
    en
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

// En settings: qué versión del mazo de cada nivel ya se sembró ("mazo_a1" = "2").
export const llaveDelMazo = (nivel: Nivel) => `mazo_${nivel.toLowerCase()}`;

// Siembra el mazo base de un nivel la primera vez y, si sube la versión, agrega solo los bloques
// nuevos. No toca las que ya existen (el usuario pudo editarlas) ni repite una que ya está en su
// cuaderno o en otro nivel.
export async function sembrarMazo(
  db: Db,
  mazo: readonly TemaMazo[],
  version: number,
  ahora: number,
  nivel: Nivel = 'A1',
): Promise<void> {
  const previa = Number((await leerAjuste(db, llaveDelMazo(nivel))) ?? 0);
  if (previa >= version) return;
  await db.withTransactionAsync(async () => {
    for (const { tema, palabras, desde = 1 } of mazo) {
      if (desde <= previa) continue;
      await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', [tema]);
      for (const [en, es, ejemplo] of palabras) {
        const id = idDelMazo(en, nivel);
        const { changes } = await db.runAsync(
          `INSERT OR IGNORE INTO notes (id, en, es, example, level, origin, created_at, updated_at)
          SELECT ?, ?, ?, ?, ?, 'base', ?, ?
          WHERE NOT EXISTS (SELECT 1 FROM notes WHERE lower(trim(en, ' .?!¿¡')) = lower(trim(?, ' .?!¿¡')))`,
          [id, en, es, ejemplo ?? null, nivel, ahora, ahora, en],
        );
        if (changes === 0) continue;
        await db.runAsync(
          'INSERT INTO note_tags (note_id, tag_id) SELECT ?, id FROM tags WHERE name = ?',
          [id, tema],
        );
      }
    }
    await crearFichasFaltantes(db, ahora);
    await guardarAjuste(db, llaveDelMazo(nivel), String(version));
  });
}
