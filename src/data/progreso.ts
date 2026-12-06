import { ESTABILIDAD_DOMINADA, ETAPA_DOMINADA } from '../domain/progreso';
import type { Db } from './database';
import type { Nivel } from './notas';

// El día de Bogotá de un repaso, en SQL (Colombia siempre es UTC-5, igual que diaBogota).
const DIA_BOGOTA = "strftime('%Y-%m-%d', (reviewed_at - 18000000) / 1000, 'unixepoch')";

// Cuántas fichas repasé cada día (sesión o Solo fichas calificando). De aquí salen la racha y el
// calendario: no hace falta una tabla de sesiones.
export async function repasosPorDia(db: Db): Promise<Map<string, number>> {
  const filas = await db.getAllAsync<{ dia: string; repasos: number }>(
    `SELECT ${DIA_BOGOTA} AS dia, COUNT(*) AS repasos FROM review_logs GROUP BY dia`,
    [],
  );
  return new Map(filas.map((f) => [f.dia, f.repasos]));
}

// Cuántas palabras hay en cada etapa. [0] = las que nunca he estudiado.
export async function palabrasPorEtapa(db: Db): Promise<number[]> {
  const filas = await db.getAllAsync<{ etapa: number; n: number }>(
    `SELECT CASE WHEN EXISTS (SELECT 1 FROM cards c WHERE c.note_id = n.id AND c.state != 0)
      THEN n.stage ELSE 0 END AS etapa, COUNT(*) AS n FROM notes n GROUP BY etapa`,
    [],
  );
  const cuenta = [0, 0, 0, 0, 0, 0];
  for (const f of filas) cuenta[f.etapa] = f.n;
  return cuenta;
}

export type DominioNivel = { nivel: Nivel; total: number; dominadas: number };

// Por nivel CEFR: cuántas palabras tengo y cuántas domino. Solo los niveles con palabras.
export function dominioPorNivel(db: Db): Promise<DominioNivel[]> {
  return db.getAllAsync<DominioNivel>(
    `SELECT n.level AS nivel, COUNT(*) AS total,
      SUM(CASE WHEN n.stage >= ? AND COALESCE(p.stability, 0) >= ? THEN 1 ELSE 0 END) AS dominadas
    FROM notes n LEFT JOIN cards p ON p.note_id = n.id AND p.direction = 'producir'
    GROUP BY n.level ORDER BY n.level`,
    [ETAPA_DOMINADA, ESTABILIDAD_DOMINADA],
  );
}

export type Dificil = { id: string; en: string; es: string; fallos: number };

// Las palabras que más veces respondí "Otra vez"; a igual número, la que fallé más reciente.
export function masDificiles(db: Db, limite = 5): Promise<Dificil[]> {
  return db.getAllAsync<Dificil>(
    `SELECT n.id, n.en, n.es, COUNT(*) AS fallos FROM review_logs l
      JOIN cards c ON c.id = l.card_id JOIN notes n ON n.id = c.note_id
    WHERE l.rating = 1 GROUP BY n.id ORDER BY fallos DESC, MAX(l.reviewed_at) DESC LIMIT ?`,
    [limite],
  );
}
