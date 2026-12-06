import { crearIndice, sugerirTemas, TEMAS_GRAMATICA } from '.';

const indice = crearIndice([
  { en: 'car', es: 'carro', temas: ['Transporte'] },
  { en: 'bus', es: 'bus', temas: ['Transporte'] },
  { en: 'Sunday', es: 'domingo', temas: ['Días y meses'] },
  { en: 'bank', es: 'banco', temas: ['La ciudad'] },
  { en: 'my', es: 'mi, mis', temas: ['Verbo to be y pronombres'] },
  { en: 'work', es: 'trabajar', temas: ['Verbos'] },
  { en: 'song', es: 'canción', temas: ['Música'] },
  { en: 'take a shower', es: 'bañarse, ducharse', temas: ['Rutina'] },
  { en: 'Nice to meet you.', es: 'Mucho gusto.', temas: ['Saludos'] },
  { en: 'good night', es: 'buenas noches (al despedirse)', temas: ['Saludos'] },
  { en: 'two', es: 'dos', temas: ['Números'] },
  { en: 'cat', es: 'gato', temas: ['Animales'] },
  { en: 'six', es: 'seis', temas: ['Números'] },
  { en: 'wake up', es: 'despertarse', temas: ['Rutina'] },
  { en: 'I am', es: 'yo soy, yo estoy', temas: ['Verbo to be y pronombres'] },
  { en: 'The check, please.', es: 'La cuenta, por favor.', temas: ['Restaurante'] },
  { en: 'so', es: 'entonces, así que', temas: ['Comodines para hablar'] },
  { en: 'you know', es: '¿sabes?, tú sabes', temas: ['Comodines para hablar'] },
  { en: 'coffee', es: 'café', temas: ['Comida'] },
]);
const { toBe, presenteSimple, presenteContinuo } = TEMAS_GRAMATICA;

test('el inglés con coma es una sola expresión: "please" solo no es del restaurante', () => {
  expect(sugerirTemas('please', '', indice).vocabulario).toEqual([]);
  expect(sugerirTemas('I want the check, please', '', indice).vocabulario).toEqual(['Restaurante']);
});

test('un comodín solo va a Comodines; dentro de una frase manda el tema de la frase', () => {
  expect(sugerirTemas('you know', '', indice).vocabulario).toEqual(['Comodines para hablar']);
  expect(sugerirTemas('So, I want coffee', '', indice).vocabulario[0]).toBe('Comida');
});

test('una palabra conocida, en inglés o en español, va a su tema', () => {
  expect(sugerirTemas('', 'carro', indice).vocabulario).toEqual(['Transporte']);
  expect(sugerirTemas('cars', '', indice).vocabulario).toEqual(['Transporte']);
  expect(sugerirTemas('', 'ducharse', indice).vocabulario).toEqual(['Rutina']);
  expect(sugerirTemas('', 'buenas noches', indice).vocabulario).toEqual(['Saludos']);
  // Sin tilde también.
  expect(sugerirTemas('', 'cancion', indice).vocabulario).toEqual(['Música']);
});

test('una frase va al tema de sus palabras, no al de los pronombres', () => {
  expect(sugerirTemas('I wash my car', 'Lavo mi carro', indice)).toEqual({
    vocabulario: ['Transporte'],
    gramatica: [presenteSimple],
  });
  // Los días pesan menos que el transporte.
  expect(sugerirTemas('The bus is full on Sunday', '', indice)).toEqual({
    vocabulario: ['Transporte', 'Días y meses'],
    gramatica: [toBe],
  });
  expect(sugerirTemas('nice to meet you', '', indice).vocabulario).toEqual(['Saludos']);
});

test('números, colores y días pesan menos; las expresiones conocidas, más', () => {
  expect(sugerirTemas('She has two cats', 'Ella tiene dos gatos', indice).vocabulario).toEqual([
    'Animales',
    'Números',
  ]);
  expect(sugerirTemas('I wake up at six', '', indice).vocabulario).toEqual(['Rutina', 'Números']);
  // "I am" son solo palabras de relleno: no arrastra la frase al tema de los pronombres.
  expect(sugerirTemas('I am eating', 'Yo estoy comiendo', indice).vocabulario).toEqual([]);
});

test('sin palabras conocidas no sugiere nada', () => {
  expect(sugerirTemas('skateboard', 'patineta', indice)).toEqual({
    vocabulario: [],
    gramatica: [],
  });
});

test('reconoce to be, presente simple y presente continuo', () => {
  const gramatica = (en: string) => sugerirTemas(en, '', indice).gramatica;
  expect(gramatica('She is tired.')).toEqual([toBe]);
  expect(gramatica("I'm not hungry")).toEqual([toBe]);
  expect(gramatica('I am eating rice')).toEqual([presenteContinuo]);
  expect(gramatica("They're playing")).toEqual([presenteContinuo]);
  expect(gramatica('I take the bus')).toEqual([presenteSimple]);
  expect(gramatica('She works in a bank')).toEqual([presenteSimple]);
  expect(gramatica('Do you like coffee?')).toEqual([presenteSimple]);
  expect(gramatica("He doesn't eat meat")).toEqual([presenteSimple]);
  expect(gramatica('Where is the bank?')).toEqual([toBe]);
});

test('no confunde frases hechas con presente simple', () => {
  const gramatica = (en: string) => sugerirTemas(en, '', indice).gramatica;
  expect(gramatica('Thank you very much')).toEqual([]);
  expect(gramatica('Can you repeat that, please?')).toEqual([]);
  expect(gramatica('I can swim')).toEqual([]);
  expect(gramatica('kitchen')).toEqual([]);
});

test('el tema de gramática no se repite como tema de vocabulario', () => {
  expect(sugerirTemas('my', '', indice)).toEqual({
    vocabulario: ['Verbo to be y pronombres'],
    gramatica: [],
  });
  expect(sugerirTemas('This is my car', '', indice)).toEqual({
    vocabulario: ['Transporte'],
    gramatica: [toBe],
  });
});
