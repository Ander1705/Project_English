// Lo que expo-speech cuenta de cada voz del celular. En Android, language llega como "en-US".
export type Voz = { identifier: string; language: string; quality: string };

const PAISES: Record<string, string> = {
  US: 'Estados Unidos',
  GB: 'Reino Unido',
  AU: 'Australia',
  CA: 'Canadá',
  IN: 'India',
  IE: 'Irlanda',
  NG: 'Nigeria',
  NZ: 'Nueva Zelanda',
  ZA: 'Sudáfrica',
};

// Las voces "network" de Google son las más naturales, pero sin internet no suenan.
export function necesitaInternet(v: Voz): boolean {
  return v.identifier.toLowerCase().includes('network');
}

export function paisDeVoz(v: Voz): string {
  const region = v.language.split(/[-_]/)[1]?.toUpperCase() ?? '';
  return PAISES[region] ?? v.language;
}

// Solo las voces en inglés, de la mejor para empezar a la peor:
// de Estados Unidos, de alta calidad y que funcionen sin internet.
export function ordenarVoces(voces: Voz[]): Voz[] {
  const puntos = (v: Voz) =>
    (/^en[-_]us$/i.test(v.language) ? 0 : 4) +
    (v.quality === 'Enhanced' ? 0 : 2) +
    (necesitaInternet(v) ? 1 : 0);
  return voces
    .filter((v) => /^en([-_]|$)/i.test(v.language))
    .sort((a, b) => puntos(a) - puntos(b) || a.identifier.localeCompare(b.identifier));
}
