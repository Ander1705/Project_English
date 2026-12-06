import { moverEtapa, mueveLaEscalera, type Escalon } from '../domain/ladder';
import {
  AJUSTES_SESION,
  armarSesion,
  type AjustesSesion,
  type Candidata,
  type Direccion,
  type HechasHoy,
  type Sesion,
} from '../domain/session';
import {
  CALIFICACION_FSRS,
  programarRevision,
  type Calificacion,
  type EstadoRepaso,
} from '../domain/srs';
import { DIA, diaBogota, inicioDelDiaBogota } from '../domain/tiempo';
import { preferencias } from './ajustes';
import type { Db, SqlValue } from './database';

export type Modo = 'sesion' | 'fichas';

// Frase = más de una palabra ("get up", "Nice to meet you."); palabra = una sola ("kitchen").
export type TipoNota = 'palabra' | 'frase';

export type FiltroNotas = {
  etiqueta?: string;
  nivel?: string;
  soloDificiles?: boolean;
  tipo?: TipoNota;
  // Busca el texto en inglés o en español, sin importar mayúsculas.
  busqueda?: string;
  // Solo las que agregué yo (cuaderno o IA), sin las del mazo base.
  soloMias?: boolean;
  // Mis errores: las que respondí "Otra vez" o en las que la IA me corrigió una oración, desde esta fecha.
  erroresDesde?: number;
};

// estabilidadR / estabilidadP: cuántos días aguanta sin repaso la ficha de reconocer (inglés
// primero) y la de producir (español primero), según FSRS. 0 = nunca estudiada.
export type NotaFicha = {
  id: string;
  en: string;
  es: string;
  example: string | null;
  estabilidadR: number;
  estabilidadP: number;
};

// El WHERE de un filtro, sobre la tabla notes (sin alias). Lo usan Solo fichas y el cuaderno.
export function filtroSql(filtro: FiltroNotas): { where: string; params: SqlValue[] } {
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
  if (filtro.tipo) {
    condiciones.push(`instr(trim(en), ' ') ${filtro.tipo === 'frase' ? '>' : '='} 0`);
  }
  const busqueda = filtro.busqueda?.trim();
  if (busqueda) {
    // % y _ son comodines en LIKE: se escapan con ! para buscar el texto tal cual.
    const patron = `%${busqueda.replace(/[!%_]/g, (c) => `!${c}`)}%`;
    condiciones.push("(en LIKE ? ESCAPE '!' OR es LIKE ? ESCAPE '!')");
    params.push(patron, patron);
  }
  if (filtro.soloMias) condiciones.push("origin != 'base'");
  if (filtro.erroresDesde !== undefined) {
    condiciones.push(
      `(id IN (SELECT c.note_id FROM review_logs l JOIN cards c ON c.id = l.card_id
        WHERE l.rating = 1 AND l.reviewed_at >= ?)
        OR id IN (SELECT note_id FROM mistakes WHERE created_at >= ?))`,
    );
    params.push(filtro.erroresDesde, filtro.erroresDesde);
  }
  return {
    where: condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '',
    params,
  };
}

// Palabras para Solo fichas y Revuelto, en el orden en que llegaron (el mazo va por temas).
export function listarNotas(db: Db, filtro: FiltroNotas = {}): Promise<NotaFicha[]> {
  const { where, params } = filtroSql(filtro);
  return db.getAllAsync<NotaFicha>(
    `SELECT id, en, es, example,
      COALESCE((SELECT stability FROM cards WHERE note_id = notes.id AND direction = 'reconocer'), 0)
        AS estabilidadR,
      COALESCE((SELECT stability FROM cards WHERE note_id = notes.id AND direction = 'producir'), 0)
        AS estabilidadP
    FROM notes ${where} ORDER BY rowid`,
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

// Después de responder: la etapa antes y después (para el resumen) y cuándo vuelve la ficha.
export type ResultadoRepaso = { antes: number; despues: number; due: number; state: number };

// Una ficha de la sesión con el texto de su palabra.
export type FichaSesion = Candidata & { en: string; es: string; example: string | null };

// Guarda una respuesta: nuevo estado FSRS de la ficha, una línea en el historial y, si fue en la
// sesión diaria, el escalón de la palabra. Todo junto o nada.
export async function guardarRepaso(
  db: Db,
  cardId: string,
  calificacion: Calificacion,
  modo: Modo,
  ahora: number,
  duracionMs: number | null = null,
): Promise<ResultadoRepaso | null> {
  let resultado: ResultadoRepaso | null = null;
  await db.withTransactionAsync(async () => {
    const fila = await db.getFirstAsync<
      EstadoRepaso & Escalon & { note_id: string; direction: Direccion }
    >(
      `SELECT c.due, c.stability, c.difficulty, c.scheduled_days, c.learning_steps, c.reps, c.lapses,
        c.state, c.last_review, c.note_id, c.direction, n.stage, n.stage_streak, n.stage_day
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
    // La escalera solo se mueve en la sesión: Solo fichas no tiene ejercicios de escribir ni completar.
    let escalon: Escalon = fila;
    if (modo === 'sesion' && mueveLaEscalera(fila.direction, fila.stage)) {
      escalon = moverEtapa(fila, calificacion, diaBogota(ahora));
      if (escalon !== fila) {
        await db.runAsync(
          'UPDATE notes SET stage = ?, stage_streak = ?, stage_day = ? WHERE id = ?',
          [escalon.stage, escalon.stage_streak, escalon.stage_day, fila.note_id],
        );
      }
    }
    resultado = { antes: fila.stage, despues: escalon.stage, due: e.due, state: e.state };
  });
  return resultado;
}

// La sesión de hoy, con dos lecturas: las fichas que pueden entrar y lo que ya se hizo hoy.
export async function sesionDeHoy(
  db: Db,
  ahora: number,
  // Sin ajustes, las nuevas por día salen de Ajustes › Estudio (las pruebas pasan los suyos).
  ajustes?: AjustesSesion,
): Promise<Sesion<FichaSesion>> {
  const limites = ajustes ?? {
    ...AJUSTES_SESION,
    nuevasPorDia: (await preferencias(db)).nuevasPorDia,
  };
  const inicio = inicioDelDiaBogota(ahora);
  const columnas = `SELECT c.id, c.note_id, c.direction, n.origin, n.stage, c.state, c.due,
      c.stability, c.last_review, n.rowid AS orden, n.en, n.es, n.example
    FROM cards c JOIN notes n ON n.id = c.note_id`;
  // Repasos que vencen hoy y fichas español → inglés de palabras que ya llegaron a Recordar.
  const repasos = await db.getAllAsync<FichaSesion>(
    `${columnas}
    WHERE (c.state != 0 AND c.due < ?) OR (c.state = 0 AND c.direction = 'producir' AND n.stage >= 2)`,
    [inicio + DIA],
  );
  // Solo las primeras nuevas, en el orden en que salen (las de clase antes que las del mazo):
  // con miles sin estudiar no hace falta traerlas todas. Van de sobra por si alguna ya salió como repaso.
  const nuevas = await db.getAllAsync<FichaSesion>(
    `${columnas}
    WHERE c.state = 0 AND c.direction = 'reconocer'
    ORDER BY n.origin = 'base', n.rowid
    LIMIT ?`,
    [limites.nuevasPorDia + 50],
  );
  const candidatas = [...repasos, ...nuevas];
  // Cada ficha cuenta una vez aunque vuelva varias veces hoy. Nueva = reconocer que estaba sin estudiar;
  // la de producir que entra al llegar a la etapa 2 cuenta como repaso (no gasta cupo de nuevas).
  const fila = await db.getFirstAsync<{ nuevas: number; total: number }>(
    `SELECT COUNT(DISTINCT CASE WHEN l.state = 0 AND c.direction = 'reconocer' THEN l.card_id END)
        AS nuevas,
      COUNT(DISTINCT l.card_id) AS total
    FROM review_logs l JOIN cards c ON c.id = l.card_id
    WHERE l.mode = 'sesion' AND l.reviewed_at >= ?`,
    [inicio],
  );
  const hechas: HechasHoy = {
    nuevas: fila?.nuevas ?? 0,
    repasos: (fila?.total ?? 0) - (fila?.nuevas ?? 0),
  };
  return armarSesion(candidatas, limites, hechas, ahora);
}

// Palabras que ya estudié (alguna de sus fichas se repasó), las que mejor sé primero. La IA las
// usa para armar frases que entienda.
export async function palabrasConocidas(db: Db, limite = 80): Promise<string[]> {
  const filas = await db.getAllAsync<{ en: string }>(
    `SELECT en FROM notes n WHERE EXISTS (SELECT 1 FROM cards c WHERE c.note_id = n.id AND c.state != 0)
      ORDER BY stage DESC, updated_at DESC LIMIT ?`,
    [limite],
  );
  return filas.map((f) => f.en);
}
