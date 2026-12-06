// Sistema de diseño de Eco (dirección Cartulina). Todo valor visual de la app sale de aquí.

export type Paleta = {
  fondo: string;
  superficie: string;
  ficha: string;
  linea: string;
  margen: string;
  texto: string;
  textoSuave: string;
  acento: string;
  sobreAcento: string;
  acentoSuave: string;
  separador: string;
  borde: string;
  pista: string;
  barra: string;
  otraVez: string;
  dificil: string;
  bien: string;
  facil: string;
  sobreCalificacion: string;
};

const claro: Paleta = {
  fondo: '#EEF2F7',
  superficie: '#FFFFFF',
  ficha: '#FDFEFF',
  linea: '#D3E0F2',
  margen: '#E5484D',
  texto: '#1F2A44',
  textoSuave: '#56617A',
  acento: '#2B59C3',
  sobreAcento: '#FFFFFF',
  acentoSuave: '#E3EBF9',
  separador: '#E3E8EF',
  borde: '#C5CEDB',
  pista: '#DFE5EE',
  barra: 'rgba(248,250,253,0.8)',
  otraVez: '#C93B3B',
  dificil: '#A86412',
  bien: '#2B59C3',
  facil: '#2F7D4F',
  sobreCalificacion: '#FFFFFF',
};

const oscuro: Paleta = {
  fondo: '#0F1724',
  superficie: '#172131',
  ficha: '#182235',
  linea: '#26344D',
  margen: '#F0686C',
  texto: '#E8EEF8',
  textoSuave: '#9AA7BE',
  acento: '#8DB0FF',
  sobreAcento: '#0F1724',
  acentoSuave: '#22335A',
  separador: '#26324A',
  borde: '#34425C',
  pista: '#1A2434',
  barra: 'rgba(15,23,36,0.78)',
  otraVez: '#FF8A8A',
  dificil: '#F2B45A',
  bien: '#8DB0FF',
  facil: '#6FD39A',
  sobreCalificacion: '#0F1724',
};

export const colores = { claro, oscuro };

// boxShadow funciona en Android con la Nueva Arquitectura (RN 0.76+).
export const sombras = {
  claro: {
    ficha: '0 1px 2px rgba(31,42,68,0.08), 0 14px 32px rgba(31,42,68,0.12)',
    boton: '0 1px 2px rgba(31,42,68,0.08), 0 10px 28px rgba(31,42,68,0.10)',
  },
  oscuro: {
    ficha: '0 1px 2px rgba(0,0,0,0.4), 0 14px 32px rgba(0,0,0,0.4)',
    boton: '0 1px 2px rgba(0,0,0,0.4), 0 10px 28px rgba(0,0,0,0.35)',
  },
};

export const fuentes = {
  palabra: 'Literata_600SemiBold',
  palabraNormal: 'Literata_400Regular',
  palabraCursiva: 'Literata_400Regular_Italic',
  ui: 'Figtree_400Regular',
  uiMedia: 'Figtree_500Medium',
  uiSemi: 'Figtree_600SemiBold',
  uiNegrita: 'Figtree_700Bold',
};

// En Android la fuente propia ya trae su grosor: no se usa fontWeight.
export const texto = {
  palabraGrande: { fontFamily: fuentes.palabra, fontSize: 52, lineHeight: 60 },
  titulo: { fontFamily: fuentes.palabra, fontSize: 32, lineHeight: 38 },
  numero: { fontFamily: fuentes.palabra, fontSize: 44, lineHeight: 64 },
  ejemplo: { fontFamily: fuentes.palabraCursiva, fontSize: 19, lineHeight: 32 },
  encabezado: { fontFamily: fuentes.uiNegrita, fontSize: 19, lineHeight: 24 },
  cuerpoFuerte: { fontFamily: fuentes.uiSemi, fontSize: 17, lineHeight: 22 },
  boton: { fontFamily: fuentes.uiSemi, fontSize: 17, lineHeight: 22 },
  cuerpo: { fontFamily: fuentes.ui, fontSize: 16, lineHeight: 24 },
  etiqueta: { fontFamily: fuentes.uiSemi, fontSize: 15, lineHeight: 20 },
  nota: { fontFamily: fuentes.ui, fontSize: 14, lineHeight: 20 },
  mini: { fontFamily: fuentes.uiMedia, fontSize: 12, lineHeight: 16 },
};

// Distancia entre las líneas de la cartulina: el texto de las fichas se apoya en ella.
export const renglon = 32;
// Altura de la línea roja del margen en las fichas.
export const margenFicha = 56;

export const espacio = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 14: 56 };

export const radios = { icono: 10, boton: 14, tarjeta: 18, ficha: 26, pildora: 999 };

export const tamanos = { toque: 48, botonIcono: 44, botonGrande: 52 };

// Resortes para Reanimated (withSpring): duración aproximada en ms y qué tanto rebota (1 = nada).
export const resortes = {
  volteo: { duration: 700, dampingRatio: 0.68 },
  retorno: { duration: 450, dampingRatio: 0.75 },
  presion: { duration: 160, dampingRatio: 1 },
  entrada: { duration: 520, dampingRatio: 0.85 },
};

export const tiempos = { rapido: 160, normal: 260, lento: 420, escalonado: 45 };
