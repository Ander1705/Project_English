import type { Db } from './database';

// Una oración mía que corrigió la IA: lo que escribí, cómo queda bien y por qué.
export type ErrorCorregido = {
  id: number;
  created_at: number;
  written: string;
  corrected: string;
  explanation: string;
};

export async function guardarError(
  db: Db,
  error: { noteId: string; escrita: string; corregida: string; explicacion: string },
  ahora: number,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO mistakes (note_id, created_at, written, corrected, explanation) VALUES (?, ?, ?, ?, ?)',
    [error.noteId, ahora, error.escrita, error.corregida, error.explicacion],
  );
}

// Los errores de una palabra, del más nuevo al más viejo.
export function erroresDeNota(db: Db, noteId: string): Promise<ErrorCorregido[]> {
  return db.getAllAsync<ErrorCorregido>(
    `SELECT id, created_at, written, corrected, explanation FROM mistakes
      WHERE note_id = ? ORDER BY created_at DESC, id DESC`,
    [noteId],
  );
}
