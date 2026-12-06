import { crearIndice, type IndiceTemas } from '../domain/temas';
import { crearFichasFaltantes, type Db } from './database';
import { filtroSql, type FiltroNotas } from './fichas';

export const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Nivel = (typeof NIVELES)[number];

// Lo que se escribe en el formulario del cuaderno.
export type DatosNota = {
  en: string;
  es: string;
  example: string | null;
  comment: string | null;
  level: Nivel;
  temas: string[];
};

export type FilaCuaderno = {
  id: string;
  en: string;
  es: string;
  stage: number;
  origin: string;
  temas: string | null;
};

export type DetalleNota = DatosNota & {
  id: string;
  origin: string;
  stage: number;
  // La próxima vez que toca repasarla (null si nunca se ha estudiado).
  proxima: number | null;
  aciertos: number;
  fallos: number;
};

// Para comparar repetidas: "Nice to meet you." y "nice to meet you" son la misma.
function clave(en: string): string {
  return en
    .trim()
    .toLowerCase()
    .replace(/^[\s.?!¿¡]+|[\s.?!¿¡]+$/g, '');
}

function limpiar(d: DatosNota): DatosNota {
  const temas: string[] = [];
  for (const t of d.temas.map((x) => x.trim()).filter(Boolean)) {
    if (!temas.some((y) => y.toLowerCase() === t.toLowerCase())) temas.push(t);
  }
  return {
    en: d.en.trim(),
    es: d.es.trim(),
    example: d.example?.trim() || null,
    comment: d.comment?.trim() || null,
    level: d.level,
    temas,
  };
}

// Mis palabras, las nuevas primero; después el mazo base en su orden.
export function listarCuaderno(db: Db, filtro: FiltroNotas = {}): Promise<FilaCuaderno[]> {
  const { where, params } = filtroSql(filtro);
  return db.getAllAsync<FilaCuaderno>(
    `SELECT id, en, es, stage, origin,
      (SELECT group_concat(name, ', ') FROM (SELECT t.name FROM note_tags nt
        JOIN tags t ON t.id = nt.tag_id WHERE nt.note_id = notes.id ORDER BY nt.rowid)) AS temas
    FROM notes ${where}
    ORDER BY origin = 'base', created_at DESC, rowid`,
    params,
  );
}

// La nota que ya tiene ese mismo inglés (sin contar mayúsculas ni signos), si existe.
export async function buscarRepetida(
  db: Db,
  en: string,
  excepto: string | null = null,
): Promise<FilaCuaderno | null> {
  return db.getFirstAsync<FilaCuaderno>(
    `SELECT id, en, es, stage, origin, NULL AS temas FROM notes
    WHERE lower(trim(en, ' .?!¿¡')) = ? AND id != ?`,
    [clave(en), excepto ?? ''],
  );
}

// Todas las palabras con sus temas, para sugerir el tema de una nueva.
export async function indiceDeTemas(db: Db): Promise<IndiceTemas> {
  const filas = await db.getAllAsync<{ en: string; es: string; tema: string }>(
    `SELECT n.en, n.es, t.name AS tema FROM notes n
    JOIN note_tags nt ON nt.note_id = n.id JOIN tags t ON t.id = nt.tag_id`,
    [],
  );
  return crearIndice(filas.map((f) => ({ en: f.en, es: f.es, temas: [f.tema] })));
}

async function ponerTemas(db: Db, id: string, temas: string[]): Promise<void> {
  await db.runAsync('DELETE FROM note_tags WHERE note_id = ?', [id]);
  for (const tema of temas) {
    // Si el tema no existe, se crea: así nace una sección nueva.
    await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', [tema]);
    await db.runAsync(
      'INSERT OR IGNORE INTO note_tags (note_id, tag_id) SELECT ?, id FROM tags WHERE name = ?',
      [id, tema],
    );
  }
}

export async function agregarNota(db: Db, datos: DatosNota, ahora: number): Promise<string> {
  const d = limpiar(datos);
  let id = '';
  await db.withTransactionAsync(async () => {
    // Id al azar de SQLite: no hace falta otra librería.
    id = `c-${(await db.getFirstAsync<{ r: string }>('SELECT lower(hex(randomblob(8))) AS r', []))!.r}`;
    await db.runAsync(
      `INSERT INTO notes (id, en, es, example, comment, level, origin, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'cuaderno', ?, ?)`,
      [id, d.en, d.es, d.example, d.comment, d.level, ahora, ahora],
    );
    await ponerTemas(db, id, d.temas);
    await crearFichasFaltantes(db, ahora, id);
  });
  return id;
}

export async function editarNota(
  db: Db,
  id: string,
  datos: DatosNota,
  ahora: number,
): Promise<void> {
  const d = limpiar(datos);
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `UPDATE notes SET en = ?, es = ?, example = ?, comment = ?, level = ?, updated_at = ?
      WHERE id = ?`,
      [d.en, d.es, d.example, d.comment, d.level, ahora, id],
    );
    await ponerTemas(db, id, d.temas);
  });
}

// Borra la palabra con sus fichas, su historial y sus temas (la base lo hace en cascada).
export async function borrarNota(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
}

export async function detalleNota(db: Db, id: string): Promise<DetalleNota | null> {
  const fila = await db.getFirstAsync<Omit<DetalleNota, 'temas'> & { temas: string | null }>(
    `SELECT n.id, n.en, n.es, n.example, n.comment, n.level, n.origin, n.stage,
      (SELECT group_concat(name, char(31)) FROM (SELECT t.name FROM note_tags nt
        JOIN tags t ON t.id = nt.tag_id WHERE nt.note_id = n.id ORDER BY nt.rowid)) AS temas,
      (SELECT min(due) FROM cards WHERE note_id = n.id AND state != 0) AS proxima,
      (SELECT count(*) FROM review_logs l JOIN cards c ON c.id = l.card_id
        WHERE c.note_id = n.id AND l.rating >= 2) AS aciertos,
      (SELECT count(*) FROM review_logs l JOIN cards c ON c.id = l.card_id
        WHERE c.note_id = n.id AND l.rating = 1) AS fallos
    FROM notes n WHERE n.id = ?`,
    [id],
  );
  if (!fila) return null;
  return { ...fila, temas: fila.temas ? fila.temas.split(String.fromCharCode(31)) : [] };
}
