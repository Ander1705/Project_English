import { armarHueco, ejercicioDe } from './ladder';
import { revisarRespuesta, usaLaPalabra } from './respuesta';

describe('ejercicio según la etapa', () => {
  const f = (
    direction: 'reconocer' | 'producir',
    stage: number,
    en = 'car',
    example: string | null = 'My car is red.',
  ) => ejercicioDe({ direction, stage, en, example }).tipo;

  test('reconocer siempre voltea; producir sube por la escalera', () => {
    expect(f('reconocer', 5)).toBe('reconocer');
    expect(f('producir', 1)).toBe('recordar');
    expect(f('producir', 2)).toBe('recordar');
    expect(f('producir', 3)).toBe('escribir');
    expect(f('producir', 4)).toBe('completar');
    expect(f('producir', 5)).toBe('crear');
  });

  test('sin ejemplo y sin frase, completar pasa a escribir', () => {
    expect(f('producir', 4, 'car', null)).toBe('escribir');
    expect(f('producir', 4, 'car', 'I like it.')).toBe('escribir');
  });
});

describe('hueco para completar', () => {
  test('tapa la palabra en su ejemplo, con su terminación', () => {
    expect(armarHueco('work', 'She works in a bank.')).toEqual({
      antes: 'She ',
      respuesta: 'works',
      despues: ' in a bank.',
    });
    expect(armarHueco('get up', 'I Get up at six.')).toEqual({
      antes: 'I ',
      respuesta: 'Get up',
      despues: ' at six.',
    });
    // "car" no se confunde con el comienzo de "scar".
    expect(armarHueco('car', 'A scar on my car.')).toEqual({
      antes: 'A scar on my ',
      respuesta: 'car',
      despues: '.',
    });
  });

  test('una frase sin ejemplo tapa su palabra más larga', () => {
    expect(armarHueco('Nice to meet you.', null)).toEqual({
      antes: '',
      respuesta: 'Nice',
      despues: ' to meet you.',
    });
    expect(armarHueco('How old are you?', null)).toEqual({
      antes: 'How ',
      respuesta: 'old',
      despues: ' are you?',
    });
    expect(armarHueco('kitchen', null)).toBeNull();
  });
});

describe('revisar lo que escribo', () => {
  test('no importan mayúsculas, signos, tildes ni contracciones', () => {
    expect(revisarRespuesta('  nice to meet you ', 'Nice to meet you.')).toBe('bien');
    expect(revisarRespuesta('I am not tired', "I'm not tired.")).toBe('bien');
    expect(revisarRespuesta('ducharse', 'bañarse, ducharse')).toBe('bien');
  });

  test('un error de dedo es casi; otra palabra está mal', () => {
    expect(revisarRespuesta('kitchn', 'kitchen')).toBe('casi');
    expect(revisarRespuesta('bed', 'bad')).toBe('casi');
    expect(revisarRespuesta('cat', 'car')).toBe('casi');
    expect(revisarRespuesta('dog', 'car')).toBe('mal');
    expect(revisarRespuesta('', 'car')).toBe('mal');
    expect(revisarRespuesta('beautifl', 'beautiful')).toBe('casi');
  });

  test('crear: la oración tiene que usar la palabra', () => {
    expect(usaLaPalabra('My brother works at night', 'work')).toBe(true);
    expect(usaLaPalabra('I have a scar', 'car')).toBe(false);
  });
});
