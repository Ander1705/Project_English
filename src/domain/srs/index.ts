import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';

export type Calificacion = 'otraVez' | 'dificil' | 'bien' | 'facil';

// Estado de repaso de una ficha tal como se guarda en SQLite: el mismo de ts-fsrs,
// pero con las fechas en milisegundos UTC. state: 0 nueva, 1 aprendiendo, 2 repaso, 3 reaprendiendo.
export type EstadoRepaso = Omit<Card, 'due' | 'last_review'> & {
  due: number;
  last_review: number | null;
};

// Número que usa FSRS (1 a 4); así se guarda en el historial.
export const CALIFICACION_FSRS: Record<Calificacion, Grade> = {
  otraVez: Rating.Again,
  dificil: Rating.Hard,
  bien: Rating.Good,
  facil: Rating.Easy,
};

// fuzz: corre un poco las fechas para que las palabras aprendidas el mismo día no vuelvan todas juntas.
const programador = fsrs(generatorParameters({ enable_fuzz: true }));

export function estadoNuevo(ahora: number): EstadoRepaso {
  return aEstado(createEmptyCard(new Date(ahora)));
}

// Calcula cuándo vuelve la ficha según cómo respondí.
export function programarRevision(
  estado: EstadoRepaso,
  calificacion: Calificacion,
  ahora: number,
): EstadoRepaso {
  const card: Card = {
    ...estado,
    due: new Date(estado.due),
    last_review: estado.last_review === null ? undefined : new Date(estado.last_review),
  };
  return aEstado(programador.next(card, new Date(ahora), CALIFICACION_FSRS[calificacion]).card);
}

function aEstado(card: Card): EstadoRepaso {
  return {
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    last_review: card.last_review?.getTime() ?? null,
  };
}
