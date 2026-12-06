import { calendario, nivelDeCalor, porcentaje, racha } from './progreso';

test('la racha cuenta los días seguidos y no se pierde hasta que termina el día', () => {
  const dias = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06'];
  expect(racha(dias, '2026-12-06')).toEqual({ actual: 2, mejor: 3, hoyEstudiado: true });
  // Hoy (7) todavía no estudio: sigue la de ayer.
  expect(racha(dias, '2026-12-07')).toEqual({ actual: 2, mejor: 3, hoyEstudiado: false });
  // Pasó un día entero sin estudiar: se perdió.
  expect(racha(dias, '2026-12-08').actual).toBe(0);
  expect(racha([], '2026-12-08')).toEqual({ actual: 0, mejor: 0, hoyEstudiado: false });
  // Cruza el cambio de mes.
  expect(racha(['2026-11-30', '2026-12-01'], '2026-12-01').actual).toBe(2);
});

test('el calendario va por semanas de lunes a domingo y termina en la semana de hoy', () => {
  // El 2026-12-06 es domingo; el 2026-12-09, miércoles.
  const semanas = calendario(new Map([['2026-12-07', 20]]), '2026-12-09', 2);
  expect(semanas.map((s) => s[0]!.dia)).toEqual(['2026-11-30', '2026-12-07']);
  expect(semanas[1]![0]).toEqual({ dia: '2026-12-07', repasos: 20, futuro: false });
  expect(semanas[1]![2]!.futuro).toBe(false);
  expect(semanas[1]![3]).toEqual({ dia: '2026-12-10', repasos: 0, futuro: true });
  expect(calendario(new Map(), '2026-12-06', 16)).toHaveLength(16);
});

test('más repasos, más oscuro; el porcentaje redondea hacia abajo', () => {
  expect([0, 1, 14, 15, 30, 49, 50, 200].map(nivelDeCalor)).toEqual([0, 1, 1, 2, 3, 3, 4, 4]);
  expect(porcentaje(399, 400)).toBe(99);
  expect(porcentaje(0, 0)).toBe(0);
});
