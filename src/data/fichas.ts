import {
  CALIFICACION_FSRS,
  programarRevision,
  type Calificacion,
  type EstadoRepaso,
} from '../domain/srs';
import type { Db, SqlValue } from './database';

export type Modo = 'sesion' | 'fichas';

export type FiltroNotas = { etiqueta?: string; nivel?: string; soloDificiles?: boolean };

export type NotaFicha = { id: string; en: string; es: string; example: string | null };

// Palabras para Solo fichas y Revuelto, en el orden en que llegaron (el mazo va por temas).
export function listarNotas(db: Db, filtro: FiltroNotas = {}): Promise<NotaFicha[]> {
  const condiciones: string[] = [];
  const params: SqlValue[] = [];
  if (filtro.etiqueta) {
    condiciones.push(
      'id IN (SELECT nt.note_id FROM note_tags nt JOIN tags t ON t.id = nt.tag_id WHERE t.name = ?)',
    );
    params.push(filtro.etiqueta);
  }
  if (filtro.nivel) {
    condiciones.push('level = ?');
    params.push(filtro.nivel);
  }
  // Difícil: la olvidé dos veces o más, o FSRS le calcula dificultad alta (va de 1 a 10).
  if (filtro.soloDificiles) {
    condiciones.push('id IN (SELECT note_id FROM cards WHERE lapses >= 2 OR difficulty >= 7)');
  }
  const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';
  return db.getAllAsync<NotaFicha>(
    `SELECT id, en, es, example FROM notes ${where} ORDER BY rowid`,
    params,
  );
}

export async function contarNotas(db: Db): Promise<number> {
  return (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM notes', []))?.n ?? 0;
}

export type Etiqueta = { name: string; total: number };

export function listarEtiquetas(db: Db): Promise<Etiqueta[]> {
  return db.getAllAsync<Etiqueta>(
    'SELECT t.name, COUNT(*) AS total FROM tags t JOIN note_tags nt ON nt.tag_id = t.id GROUP BY t.id ORDER BY t.id',
    [],
  );
}

// Guarda una respuesta: nuevo estado FSRS de la ficha y una línea en el historial, juntos o nada.
export async function guardarRepaso(
  db: Db,
  cardId: string,
  calificacion: Calificacion,
  modo: Modo,
  ahora: number,
  duracionMs: number | null = null,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const fila = await db.getFirstAsync<EstadoRepaso & { stage: number }>(
      `SELECT c.due, c.stability, c.difficulty, c.scheduled_days, c.learning_steps, c.reps, c.lapses,
        c.state, c.last_review, n.stage
      FROM cards c JOIN notes n ON n.id = c.note_id WHERE c.id = ?`,
      [cardId],
    );
    // La palabra se borró mientras se estudiaba: no hay nada que guardar.
    if (!fila) return;
    const e = programarRevision(fila, calificacion, ahora);
    await db.runAsync(
      `UPDATE cards SET due = ?, stability = ?, difficulty = ?, scheduled_days = ?, learning_steps = ?,
        reps = ?, lapses = ?, state = ?, last_review = ? WHERE id = ?`,
      [
        e.due,
        e.stability,
        e.difficulty,
        e.scheduled_days,
        e.learning_steps,
        e.reps,
        e.lapses,
        e.state,
        e.last_review,
        cardId,
      ],
    );
    await db.runAsync(
      `INSERT INTO review_logs (card_id, rating, mode, state, stage, reviewed_at, duration_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [cardId, CALIFICACION_FSRS[calificacion], modo, fila.state, fila.stage, ahora, duracionMs],
    );
  });
}
