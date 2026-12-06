export type SqlValue = string | number | null;

// Lo que usamos de expo-sqlite. En las pruebas lo cumple sql.js (ver dbPrueba.ts).
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlValue[]): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: SqlValue[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

// SQLite usa una sola conexión: si una transacción empieza mientras otra sigue abierta, falla
// ("cannot start a transaction within a transaction"). Esta envoltura las pone en fila.
export function transaccionesEnFila(db: Db): Db {
  let fila: Promise<void> = Promise.resolve();
  return {
    execAsync: (sql) => db.execAsync(sql),
    runAsync: (sql, params) => db.runAsync(sql, params),
    getAllAsync: <T>(sql: string, params: SqlValue[]) => db.getAllAsync<T>(sql, params),
    getFirstAsync: <T>(sql: string, params: SqlValue[]) => db.getFirstAsync<T>(sql, params),
    withTransactionAsync(task) {
      const turno = fila.then(() => db.withTransactionAsync(task));
      // Si una falla, la siguiente igual se ejecuta.
      fila = turno.catch(() => undefined);
      return turno;
    },
  };
}

export const DATABASE_NAME = 'eco.db';

// Cada cambio de la base es un elemento nuevo al final. Nunca se edita uno que ya salió.
// Fechas en milisegundos UTC; días ("2026-12-05") en hora de Bogotá.
export const MIGRATIONS: readonly string[] = [
  `CREATE TABLE notes (
  id TEXT PRIMARY KEY NOT NULL,
  en TEXT NOT NULL CHECK (length(trim(en)) > 0),
  es TEXT NOT NULL CHECK (length(trim(es)) > 0),
  example TEXT,
  level TEXT NOT NULL DEFAULT 'A1' CHECK (level IN ('A1','A2','B1','B2','C1','C2')),
  origin TEXT NOT NULL CHECK (origin IN ('base','cuaderno','ia')),
  comment TEXT,
  stage INTEGER NOT NULL DEFAULT 1 CHECK (stage BETWEEN 1 AND 5),
  stage_streak INTEGER NOT NULL DEFAULT 0,
  stage_day TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_notes_en ON notes (lower(en));
CREATE TABLE cards (
  id TEXT PRIMARY KEY NOT NULL,
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('reconocer','producir')),
  due INTEGER NOT NULL,
  stability REAL NOT NULL DEFAULT 0,
  difficulty REAL NOT NULL DEFAULT 0,
  scheduled_days INTEGER NOT NULL DEFAULT 0,
  learning_steps INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  state INTEGER NOT NULL DEFAULT 0 CHECK (state BETWEEN 0 AND 3),
  last_review INTEGER,
  UNIQUE (note_id, direction)
);
CREATE INDEX idx_cards_due ON cards (due);
CREATE TABLE review_logs (
  id INTEGER PRIMARY KEY,
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 4),
  mode TEXT NOT NULL CHECK (mode IN ('sesion','fichas')),
  state INTEGER NOT NULL,
  stage INTEGER NOT NULL,
  reviewed_at INTEGER NOT NULL,
  duration_ms INTEGER
);
CREATE INDEX idx_review_logs_card ON review_logs (card_id);
CREATE INDEX idx_review_logs_time ON review_logs (reviewed_at);
CREATE TABLE tags (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(name)) > 0)
);
CREATE TABLE note_tags (
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (note_id, tag_id)
);
CREATE INDEX idx_note_tags_tag ON note_tags (tag_id);
CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`,
  // 2: IA. Cada llamada con su gasto (para el medidor y el tope del mes) y las respuestas guardadas.
  `CREATE TABLE ai_usage (
  id INTEGER PRIMARY KEY,
  created_at INTEGER NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  feature TEXT NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  cost_usd REAL NOT NULL,
  cost_cop REAL NOT NULL
);
CREATE INDEX idx_ai_usage_time ON ai_usage (created_at);
CREATE TABLE ai_cache (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  created_at INTEGER NOT NULL
);`,
  // 3: Mis errores. Las oraciones que me corrigió la IA, ligadas a la palabra.
  `CREATE TABLE mistakes (
  id INTEGER PRIMARY KEY,
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  written TEXT NOT NULL,
  corrected TEXT NOT NULL,
  explanation TEXT NOT NULL
);
CREATE INDEX idx_mistakes_note ON mistakes (note_id);
CREATE INDEX idx_mistakes_time ON mistakes (created_at);`,
];

export async function migrate(db: Db): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  for (let i = row?.user_version ?? 0; i < MIGRATIONS.length; i += 1) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[i]!);
      await db.execAsync(`PRAGMA user_version = ${i + 1}`);
    });
  }
}

export async function leerAjuste(db: Db, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function guardarAjuste(db: Db, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

// Crea las dos fichas (inglés → español y español → inglés) de toda nota que no las tenga.
// Una ficha nueva tiene todo su estado FSRS en 0, que es lo que ponen los DEFAULT de la tabla.
// Sin noteId revisa todas las notas (al sembrar el mazo); con noteId, solo esa (al agregar una).
export async function crearFichasFaltantes(db: Db, ahora: number, noteId?: string): Promise<void> {
  for (const [direccion, sufijo] of [
    ['reconocer', ':r'],
    ['producir', ':p'],
  ] as const) {
    await db.runAsync(
      'INSERT OR IGNORE INTO cards (id, note_id, direction, due) SELECT id || ?, id, ?, ? FROM notes' +
        (noteId ? ' WHERE id = ?' : ''),
      noteId ? [sufijo, direccion, ahora, noteId] : [sufijo, direccion, ahora],
    );
  }
}
