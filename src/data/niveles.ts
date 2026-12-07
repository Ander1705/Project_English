import type { NotaPrueba } from '../domain/niveles';
import { leerAjuste, type Db } from './database';
import { MAZO_A1, VERSION_MAZO_A1 } from './mazoA1';
import { MAZO_A2, VERSION_MAZO_A2 } from './mazoA2';
import { NIVELES, type Nivel } from './notas';
import { llaveDelMazo, sembrarMazo, type TemaMazo } from './semilla';

// Los niveles con mazo base. B1 en adelante se escribe o se genera con IA más adelante.
const MAZOS: Partial<Record<Nivel, { mazo: readonly TemaMazo[]; version: number }>> = {
  A1: { mazo: MAZO_A1, version: VERSION_MAZO_A1 },
  A2: { mazo: MAZO_A2, version: VERSION_MAZO_A2 },
};

// A1 está abierto desde el principio; cada nivel siguiente, desde que pasé la prueba del anterior.
export async function nivelesAbiertos(db: Db): Promise<Nivel[]> {
  const abiertos: Nivel[] = [];
  for (const nivel of NIVELES) {
    if (!MAZOS[nivel]) break;
    if (nivel !== 'A1' && (await leerAjuste(db, llaveDelMazo(nivel))) === null) break;
    abiertos.push(nivel);
  }
  return abiertos;
}

export async function abrirNivel(db: Db, nivel: Nivel, ahora = Date.now()): Promise<void> {
  const base = MAZOS[nivel];
  if (base) await sembrarMazo(db, base.mazo, base.version, ahora, nivel);
}

// Al abrir la app: siembra o actualiza el mazo de cada nivel abierto.
export async function sembrarNiveles(db: Db, ahora: number): Promise<void> {
  for (const nivel of await nivelesAbiertos(db)) await abrirNivel(db, nivel, ahora);
}

// La prueba que toca: del último nivel abierto al siguiente, si el siguiente ya tiene mazo.
export async function pruebaQueToca(db: Db): Promise<{ de: Nivel; a: Nivel } | null> {
  const abiertos = await nivelesAbiertos(db);
  const de = abiertos[abiertos.length - 1] ?? 'A1';
  const a = NIVELES[NIVELES.indexOf(de) + 1];
  return a && MAZOS[a] ? { de, a } : null;
}

// Las palabras con un tema (para las opciones falsas): las de un nivel (las del mazo y las mías) o,
// sin nivel, todas.
export function notasConTema(db: Db, nivel?: Nivel): Promise<NotaPrueba[]> {
  return db.getAllAsync<NotaPrueba>(
    `SELECT n.id, n.en, n.es, (SELECT t.name FROM note_tags nt JOIN tags t ON t.id = nt.tag_id
      WHERE nt.note_id = n.id ORDER BY t.id LIMIT 1) AS tema
    FROM notes n${nivel ? ' WHERE n.level = ?' : ''}`,
    nivel ? [nivel] : [],
  );
}
