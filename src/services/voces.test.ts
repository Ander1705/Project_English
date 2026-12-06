import { necesitaInternet, ordenarVoces, paisDeVoz, type Voz } from './voces';

const voz = (identifier: string, language: string, quality = 'Default'): Voz => ({
  identifier,
  language,
  quality,
});

test('deja solo el inglés y pone primero la mejor de Estados Unidos que funciona sin internet', () => {
  const voces = [
    voz('es-us-x-esd-local', 'es-US', 'Enhanced'),
    voz('en-gb-x-gba-local', 'en-GB', 'Enhanced'),
    voz('en-us-x-iom-network', 'en-US', 'Enhanced'),
    voz('en-US-language', 'en-US'),
    voz('en-us-x-tpf-local', 'en-US', 'Enhanced'),
  ];
  expect(ordenarVoces(voces).map((v) => v.identifier)).toEqual([
    'en-us-x-tpf-local',
    'en-us-x-iom-network',
    'en-US-language',
    'en-gb-x-gba-local',
  ]);
});

test('dice de qué país es y si necesita internet', () => {
  expect(paisDeVoz(voz('en-gb-x-gba-local', 'en-GB'))).toBe('Reino Unido');
  expect(paisDeVoz(voz('raro', 'en'))).toBe('en');
  expect(necesitaInternet(voz('en-us-x-iom-network', 'en-US'))).toBe(true);
  expect(necesitaInternet(voz('en-us-x-tpf-local', 'en-US'))).toBe(false);
});
