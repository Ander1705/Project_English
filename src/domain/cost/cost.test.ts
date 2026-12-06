import { inicioDelMesBogota } from '../tiempo';
import { aNumero, consultasPorTope, costoUsd, esGratis, estadoTope, formatoCop } from '.';

test('tokens → dólares según el precio por millón', () => {
  expect(costoUsd({ entrada: 1_000_000, salida: 0 }, { entrada: 1, salida: 5 })).toBe(1);
  expect(costoUsd({ entrada: 2000, salida: 400 }, { entrada: 1, salida: 5 })).toBeCloseTo(0.004);
  expect(costoUsd({ entrada: 5000, salida: 900 }, { entrada: 0, salida: 0 })).toBe(0);
  expect(esGratis({ entrada: 0, salida: 0 })).toBe(true);
  expect(esGratis({ entrada: 1, salida: 5 })).toBe(false);
});

test('el tope avisa al 80 % y bloquea al 100 %', () => {
  expect(estadoTope(0, 2000)).toBe('libre');
  expect(estadoTope(1599, 2000)).toBe('libre');
  expect(estadoTope(1600, 2000)).toBe('aviso');
  expect(estadoTope(2000, 2000)).toBe('bloqueado');
  expect(estadoTope(0, 0)).toBe('bloqueado');
});

test('pesos con punto de miles', () => {
  expect(formatoCop(0)).toBe('$0');
  expect(formatoCop(999)).toBe('$999');
  expect(formatoCop(1234.6)).toBe('$1.235');
  expect(formatoCop(2000000)).toBe('$2.000.000');
});

test('cuántas consultas caben en el tope', () => {
  // Una consulta típica con $0,10 / $0,50 por millón: 0,00028 dólares = 0,896 pesos a 3.200.
  expect(consultasPorTope(2000, 3200, { entrada: 0.1, salida: 0.5 })).toBe(2232);
  expect(consultasPorTope(0, 3200, { entrada: 0.1, salida: 0.5 })).toBe(0);
  expect(consultasPorTope(2000, 3200, { entrada: 0, salida: 0 })).toBe(Infinity);
});

test('el mes empieza a medianoche de Bogotá', () => {
  // 1 de diciembre, 3 a. m. en UTC = 30 de noviembre, 10 p. m. en Bogotá: todavía es noviembre.
  expect(inicioDelMesBogota(Date.UTC(2026, 11, 1, 3))).toBe(Date.UTC(2026, 10, 1, 5));
  expect(inicioDelMesBogota(Date.UTC(2026, 11, 6, 15))).toBe(Date.UTC(2026, 11, 1, 5));
});

test('los pesos que escribo en Ajustes, al estilo colombiano; vacío no cuenta como 0', () => {
  expect(aNumero('2.000')).toBe(2000);
  expect(aNumero('3200,5')).toBe(3200.5);
  expect(aNumero(' 1500 ')).toBe(1500);
  expect(aNumero('')).toBeNaN();
  expect(aNumero('dos mil')).toBeNaN();
});
