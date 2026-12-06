import { buscarEn as buscarEnPreparadas, prepararBusqueda, resaltar } from './buscar';

const nota = (id: string, en: string, es: string, example: string | null = null) => ({
  id,
  en,
  es,
  example,
});
const notas = [
  nota('1', 'car', 'carro', 'My car is red.'),
  nota('2', 'card', 'tarjeta'),
  nota('3', 'What about you?', '¿Y tú?'),
  nota('4', 'excited', 'emocionado', 'We are excited about the trip.'),
  nota('5', 'get up', 'levantarse', 'I get up at six.'),
  nota('6', 'song', 'canción'),
];
const buscarEn = (lista: typeof notas, texto: string) =>
  buscarEnPreparadas(prepararBusqueda(lista), texto);
const ids = (r: {
  significa: { id: string }[];
  enFrases: { id: string }[];
  enEjemplos: { id: string }[];
}) => ({
  significa: r.significa.map((n) => n.id),
  enFrases: r.enFrases.map((n) => n.id),
  enEjemplos: r.enEjemplos.map((n) => n.id),
});

test('separa lo que significa, las frases que la tienen y los ejemplos', () => {
  expect(ids(buscarEn(notas, 'About'))).toEqual({
    significa: [],
    enFrases: ['3'],
    enEjemplos: ['4'],
  });
  expect(ids(buscarEn(notas, 'car'))).toEqual({ significa: ['1'], enFrases: [], enEjemplos: [] });
  expect(ids(buscarEn(notas, ' get up '))).toEqual({
    significa: ['5'],
    enFrases: [],
    enEjemplos: [],
  });
  expect(ids(buscarEn(notas, 'up'))).toEqual({ significa: [], enFrases: ['5'], enEjemplos: [] });
});

test('busca en español y sin tildes; nada si está vacío', () => {
  expect(ids(buscarEn(notas, 'cancion')).significa).toEqual(['6']);
  expect(ids(buscarEn(notas, '¿?'))).toEqual({ significa: [], enFrases: [], enEjemplos: [] });
});

test('el inglés con coma es una sola frase; los números cuentan', () => {
  const lista = [
    nota('7', 'Can you repeat that, please?', '¿Puede repetir eso, por favor?'),
    nota('8', '50% off', 'mitad de precio'),
  ];
  expect(ids(buscarEn(lista, 'please'))).toEqual({
    significa: [],
    enFrases: ['7'],
    enEjemplos: [],
  });
  expect(ids(buscarEn(lista, 'can you repeat that please')).significa).toEqual(['7']);
  expect(ids(buscarEn(lista, '60% off')).significa).toEqual([]);
  expect(ids(buscarEn(lista, '50 off')).significa).toEqual(['8']);
});

test('resalta la palabra entera, aunque cambien mayúsculas y tildes', () => {
  expect(resaltar('What about you? About ten.', 'about')).toEqual([
    { texto: 'What ', resaltado: false },
    { texto: 'about', resaltado: true },
    { texto: ' you? ', resaltado: false },
    { texto: 'About', resaltado: true },
    { texto: ' ten.', resaltado: false },
  ]);
  expect(resaltar('My card', 'car')).toEqual([{ texto: 'My card', resaltado: false }]);
  expect(resaltar('Una canción', 'cancion')).toEqual([
    { texto: 'Una ', resaltado: false },
    { texto: 'canción', resaltado: true },
  ]);
});
