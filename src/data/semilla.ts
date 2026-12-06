import { crearFichasFaltantes, guardarAjuste, leerAjuste, type Db } from './database';

// Una palabra del mazo: [inglés, español, ejemplo opcional].
export type EntradaMazo = readonly [en: string, es: string, ejemplo?: string];
export type TemaMazo = { tema: string; palabras: readonly EntradaMazo[] };

// Id fija a partir del inglés: si el mazo se actualiza, la misma palabra no se duplica.
export function idDelMazo(en: string): string {
  return (
    'a1-' +
    en
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  );
}

// Siembra el mazo base la primera vez y, si sube la versión, agrega solo las palabras nuevas.
// No toca las que ya existen: el usuario pudo editarlas.
// shortcut: una palabra base que el usuario borró vuelve al subir la versión; guardar las borradas si molesta.
export async function sembrarMazo(
  db: Db,
  mazo: readonly TemaMazo[],
  version: number,
  ahora: number,
): Promise<void> {
  if (Number((await leerAjuste(db, 'mazo_a1')) ?? 0) >= version) return;
  await db.withTransactionAsync(async () => {
    for (const { tema, palabras } of mazo) {
      await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', [tema]);
      for (const [en, es, ejemplo] of palabras) {
        const id = idDelMazo(en);
        const { changes } = await db.runAsync(
          `INSERT OR IGNORE INTO notes (id, en, es, example, level, origin, created_at, updated_at)
          VALUES (?, ?, ?, ?, 'A1', 'base', ?, ?)`,
          [id, en, es, ejemplo ?? null, ahora, ahora],
        );
        if (changes === 0) continue;
        await db.runAsync(
          'INSERT INTO note_tags (note_id, tag_id) SELECT ?, id FROM tags WHERE name = ?',
          [id, tema],
        );
      }
    }
    await crearFichasFaltantes(db, ahora);
    await guardarAjuste(db, 'mazo_a1', String(version));
  });
}
