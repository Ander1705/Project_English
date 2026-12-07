import { aHora, esHora, formatoHora, proximosAvisos } from './recordatorio';

// 2026-12-07 a las 10:00 a. m. en Bogotá (15:00 UTC).
const ahora = Date.UTC(2026, 11, 7, 15);

test('la hora se escribe como en Colombia y solo vale una hora del reloj', () => {
  expect(['00:05', '12:00', '19:30', '23:59'].map(formatoHora)).toEqual([
    '12:05 a. m.',
    '12:00 p. m.',
    '7:30 p. m.',
    '11:59 p. m.',
  ]);
  expect(aHora(7, 5)).toBe('07:05');
  expect(['07:05', '23:59'].every(esHora)).toBe(true);
  expect(['', '24:00', '7:05', '12:60', 'hola'].some(esHora)).toBe(false);
});

test('suena hoy si todavía no estudio y no ha pasado la hora; si no, desde mañana', () => {
  const [primero, segundo] = proximosAvisos('19:00', ahora, false);
  // 7:00 p. m. en Bogotá = 00:00 UTC del día siguiente.
  expect(new Date(primero!).toISOString()).toBe('2026-12-08T00:00:00.000Z');
  expect(new Date(segundo!).toISOString()).toBe('2026-12-09T00:00:00.000Z');
  // Ya estudié hoy: el primero es mañana.
  expect(new Date(proximosAvisos('19:00', ahora, true)[0]!).toISOString()).toBe(
    '2026-12-09T00:00:00.000Z',
  );
  // Las 8:00 a. m. de hoy ya pasaron.
  expect(new Date(proximosAvisos('08:00', ahora, false)[0]!).toISOString()).toBe(
    '2026-12-08T13:00:00.000Z',
  );
  expect(proximosAvisos('19:00', ahora, false)).toHaveLength(30);
});
