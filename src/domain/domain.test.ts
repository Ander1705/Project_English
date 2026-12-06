import { moverEtapa, mueveLaEscalera } from './ladder';
import { AJUSTES_SESION, armarSesion, reencolar, type Candidata } from './session';
import { programarRevision, type EstadoRepaso } from './srs';
import { DIA, MINUTO, diaBogota, diasHasta, inicioDelDiaBogota } from './tiempo';

const ahora = Date.UTC(2026, 11, 5, 15); // 5 dic 2026, 10:00 en Bogotá

describe('tiempo', () => {
  test('el día cambia a la medianoche de Bogotá, no a la de UTC', () => {
    expect(diaBogota(Date.UTC(2026, 11, 6, 4, 59))).toBe('2026-12-05');
    expect(diaBogota(Date.UTC(2026, 11, 6, 5, 0))).toBe('2026-12-06');
    expect(inicioDelDiaBogota(Date.UTC(2026, 11, 6, 4, 59))).toBe(Date.UTC(2026, 11, 5, 5));
    expect(inicioDelDiaBogota(Date.UTC(2026, 11, 6, 5, 0))).toBe(Date.UTC(2026, 11, 6, 5));
  });

  test('cuenta los días por calendario: a las 11 p. m., algo de la 1 a. m. es mañana', () => {
    const noche = Date.UTC(2026, 11, 6, 4); // 5 dic, 11 p. m. en Bogotá
    expect(diasHasta(noche + 2 * 60 * MINUTO, noche)).toBe(1);
    expect(diasHasta(noche - 60 * MINUTO, noche)).toBe(0);
    expect(diasHasta(noche + 3 * DIA, noche)).toBe(3);
    expect(diasHasta(noche - 2 * DIA, noche)).toBe(-2);
  });
});

describe('srs', () => {
  // Una ficha nueva tal como la deja SQLite (los DEFAULT de la tabla cards).
  const nueva: EstadoRepaso = {
    due: ahora,
    stability: 0,
    difficulty: 0,
    scheduled_days: 0,
    learning_steps: 0,
    reps: 0,
    lapses: 0,
    state: 0,
    last_review: null,
  };

  test('una ficha nueva calificada Bien vuelve a los 10 minutos y luego en días', () => {
    const primera = programarRevision(nueva, 'bien', ahora);
    expect(primera.state).toBe(1);
    expect(primera.due).toBe(ahora + 10 * MINUTO);
    expect(primera.last_review).toBe(ahora);

    const segunda = programarRevision(primera, 'bien', primera.due);
    expect(segunda.state).toBe(2);
    expect(segunda.due).toBeGreaterThanOrEqual(primera.due + DIA);
  });

  test('Otra vez en una ficha aprendida cuenta un olvido y la vuelve a aprender', () => {
    let e = programarRevision(nueva, 'facil', ahora);
    expect(e.state).toBe(2);
    e = programarRevision(e, 'otraVez', e.due);
    expect(e.state).toBe(3);
    expect(e.lapses).toBe(1);
  });

  test('Fácil la aleja más que Bien, y Bien más que Difícil', () => {
    const base = programarRevision(
      programarRevision(nueva, 'bien', ahora),
      'bien',
      ahora + 10 * MINUTO,
    );
    const cuando = base.due;
    const dificil = programarRevision(base, 'dificil', cuando).due;
    const bien = programarRevision(base, 'bien', cuando).due;
    const facil = programarRevision(base, 'facil', cuando).due;
    expect(dificil).toBeLessThan(bien);
    expect(bien).toBeLessThan(facil);
  });

  test('da siempre el mismo resultado con los mismos datos', () => {
    const e = programarRevision(nueva, 'facil', ahora);
    expect(programarRevision(e, 'bien', e.due)).toEqual(programarRevision(e, 'bien', e.due));
  });
});

describe('escalera', () => {
  const inicio = { stage: 1, stage_streak: 0, stage_day: null };

  test('sube con dos aciertos en días distintos', () => {
    const uno = moverEtapa(inicio, 'bien', '2026-12-05');
    expect(uno).toEqual({ stage: 1, stage_streak: 1, stage_day: '2026-12-05' });
    expect(moverEtapa(uno, 'facil', '2026-12-06')).toEqual({
      stage: 2,
      stage_streak: 0,
      stage_day: '2026-12-06',
    });
  });

  test('dos aciertos el mismo día no suben', () => {
    const uno = moverEtapa(inicio, 'bien', '2026-12-05');
    expect(moverEtapa(uno, 'bien', '2026-12-05')).toBe(uno);
  });

  test('Otra vez baja un escalón y borra la racha; nunca baja de 1', () => {
    expect(
      moverEtapa({ stage: 3, stage_streak: 1, stage_day: '2026-12-04' }, 'otraVez', '2026-12-05'),
    ).toEqual({
      stage: 2,
      stage_streak: 0,
      stage_day: '2026-12-05',
    });
    expect(moverEtapa(inicio, 'otraVez', '2026-12-05').stage).toBe(1);
  });

  test('Difícil no mueve nada y la etapa 5 es el tope', () => {
    const e = { stage: 2, stage_streak: 1, stage_day: '2026-12-04' };
    expect(moverEtapa(e, 'dificil', '2026-12-05')).toBe(e);
    const tope = { stage: 5, stage_streak: 0, stage_day: '2026-12-04' };
    expect(moverEtapa(tope, 'bien', '2026-12-05')).toBe(tope);
  });

  test('en la etapa 1 la mueve reconocer; desde la 2, producir', () => {
    expect(mueveLaEscalera('reconocer', 1)).toBe(true);
    expect(mueveLaEscalera('producir', 1)).toBe(false);
    expect(mueveLaEscalera('producir', 3)).toBe(true);
    expect(mueveLaEscalera('reconocer', 3)).toBe(false);
  });
});

describe('sesión diaria', () => {
  let n = 0;
  const ficha = (cambios: Partial<Candidata>): Candidata => {
    n += 1;
    return {
      id: `c${n}`,
      note_id: `n${n}`,
      direction: 'reconocer',
      origin: 'base',
      stage: 1,
      state: 0,
      due: ahora,
      stability: 0,
      last_review: null,
      orden: n,
      ...cambios,
    };
  };
  const repaso = (diasDesdeRepaso: number, stability: number, cambios: Partial<Candidata> = {}) =>
    ficha({
      state: 2,
      stability,
      last_review: ahora - diasDesdeRepaso * DIA,
      due: ahora - DIA,
      ...cambios,
    });
  const ids = (s: { fichas: Candidata[] }) => s.fichas.map((c) => c.id);
  const nada = { nuevas: 0, repasos: 0 };

  test('sin fichas no hay sesión', () => {
    expect(armarSesion([], AJUSTES_SESION, nada, ahora)).toEqual({ fichas: [], atrasadas: 0 });
  });

  test('primero los repasos (el más cerca de olvidarse antes), luego las nuevas', () => {
    const nueva = ficha({});
    const tranquila = repaso(10, 30); // 10 días de 30 de estabilidad
    const urgente = repaso(10, 5); // 10 días de 5: ya casi se olvida
    const aprendiendo = ficha({ state: 1, last_review: ahora - 11 * MINUTO, due: ahora - MINUTO });
    expect(
      ids(armarSesion([nueva, tranquila, urgente, aprendiendo], AJUSTES_SESION, nada, ahora)),
    ).toEqual([aprendiendo.id, urgente.id, tranquila.id, nueva.id]);
  });

  test('los repasos van por día y las que estoy aprendiendo por minutos', () => {
    const estaNoche = repaso(3, 5, { due: ahora + 8 * 60 * MINUTO }); // vence a las 6 p. m.
    const manana = repaso(1, 5, { due: ahora + DIA });
    const enCincoMinutos = ficha({ state: 1, last_review: ahora, due: ahora + 5 * MINUTO });
    expect(
      ids(armarSesion([estaNoche, manana, enCincoMinutos], AJUSTES_SESION, nada, ahora)),
    ).toEqual([estaNoche.id]);
  });

  test('las palabras de clase salen antes que las del mazo base, y respeta el cupo del día', () => {
    const base = [ficha({}), ficha({}), ficha({})];
    const clase = ficha({ origin: 'cuaderno' });
    const s = armarSesion(
      [...base, clase],
      { nuevasPorDia: 3, maxRepasos: 60 },
      { nuevas: 1, repasos: 0 },
      ahora,
    );
    expect(ids(s)).toEqual([clase.id, base[0]!.id]);
  });

  test('con repasos atrasados hay tope y entran la mitad de nuevas', () => {
    const repasos = Array.from({ length: 5 }, () => repaso(3, 2));
    const nuevas = Array.from({ length: 4 }, () => ficha({}));
    const s = armarSesion([...repasos, ...nuevas], { nuevasPorDia: 4, maxRepasos: 3 }, nada, ahora);
    expect(s.atrasadas).toBe(2);
    expect(s.fichas.filter((c) => c.state === 0)).toHaveLength(2);
    expect(s.fichas).toHaveLength(5);
  });

  test('una sola ficha por palabra', () => {
    const reconocer = repaso(5, 2, { note_id: 'casa' });
    const producir = ficha({ note_id: 'casa', direction: 'producir', stage: 2 });
    expect(ids(armarSesion([reconocer, producir], AJUSTES_SESION, nada, ahora))).toEqual([
      reconocer.id,
    ]);
  });

  test('se repite al final la que vuelve en minutos, no la que vuelve en días', () => {
    const otraVez = ficha({ state: 1, due: ahora + MINUTO });
    const aprendida = ficha({ state: 2, due: ahora + 3 * DIA });
    const cola = [ficha({})];
    expect(reencolar(cola, otraVez, ahora)).toEqual([...cola, otraVez]);
    expect(reencolar(cola, aprendida, ahora)).toBe(cola);
  });

  test('la ficha español → inglés entra al llegar a Recordar, sin gastar cupo de nuevas', () => {
    const producir = ficha({ direction: 'producir', stage: 2 });
    const todaviaNo = ficha({ direction: 'producir', stage: 1 });
    const s = armarSesion([producir, todaviaNo], { nuevasPorDia: 0, maxRepasos: 60 }, nada, ahora);
    expect(ids(s)).toEqual([producir.id]);
  });
});
