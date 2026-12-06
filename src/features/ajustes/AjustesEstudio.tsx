import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  guardarPreferencia,
  NUEVAS_MAXIMO,
  preferencias,
  type DireccionFichas,
  type Movimiento,
  type Preferencias,
  type Tema,
} from '@/data/ajustes';
import { abrirDb } from '@/data/db';
import { Chip } from '@/ui/Chip';
import { aplicarMovimiento } from '@/ui/movimiento';
import { aplicarTema, useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

const DIRECCIONES: [DireccionFichas, string][] = [
  ['enEs', 'Inglés → Español'],
  ['esEn', 'Español → Inglés'],
  ['mezclado', 'Mezclado'],
];
const TEMAS: [Tema, string][] = [
  ['sistema', 'Como el celular'],
  ['claro', 'Claro'],
  ['oscuro', 'Oscuro'],
];
const MOVIMIENTOS: [Movimiento, string][] = [
  ['sistema', 'Como el celular'],
  ['reducido', 'Reducido'],
];

// Ajustes › Estudio y Apariencia: cuántas palabras nuevas, cómo empieza Solo fichas, tema y movimiento.
export function AjustesEstudio() {
  const { c } = useTema();
  const [p, setP] = useState<Preferencias | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let vigente = true;
    abrirDb()
      .then(preferencias)
      .then((leidas) => vigente && setP(leidas))
      .catch(() => vigente && setFallo(true));
    return () => {
      vigente = false;
    };
  }, []);

  if (!p) {
    return fallo ? (
      <Text style={[texto.nota, { color: c.otraVez }]}>No se pudieron leer tus ajustes.</Text>
    ) : null;
  }

  // Se ve al instante; se guarda detrás.
  const cambiar = <K extends keyof Preferencias>(clave: K, valor: Preferencias[K]) => {
    setP({ ...p, [clave]: valor });
    if (clave === 'tema') aplicarTema(valor as Tema);
    if (clave === 'movimiento') aplicarMovimiento(valor as Movimiento);
    abrirDb()
      .then((db) => guardarPreferencia(db, clave, valor))
      .then(
        () => setFallo(false),
        () => setFallo(true),
      );
  };

  const opciones = <T extends string>(
    lista: [T, string][],
    actual: T,
    alElegir: (v: T) => void,
  ) => (
    <View style={styles.chips}>
      {lista.map(([valor, etiqueta]) => (
        <Chip
          key={valor}
          etiqueta={etiqueta}
          activo={valor === actual}
          onPress={() => alElegir(valor)}
        />
      ))}
    </View>
  );

  const paso = (cuanto: 1 | -1) => {
    const limite = cuanto < 0 ? p.nuevasPorDia <= 0 : p.nuevasPorDia >= NUEVAS_MAXIMO;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={cuanto < 0 ? 'Una palabra nueva menos' : 'Una palabra nueva más'}
        accessibilityState={{ disabled: limite }}
        disabled={limite}
        onPress={() => cambiar('nuevasPorDia', p.nuevasPorDia + cuanto)}
        style={({ pressed }) => [
          styles.paso,
          { backgroundColor: c.superficie, borderColor: c.borde, opacity: limite ? 0.4 : 1 },
          pressed && styles.presionado,
        ]}>
        <SymbolView
          name={
            cuanto < 0
              ? { ios: 'minus', android: 'remove', web: 'remove' }
              : { ios: 'plus', android: 'add', web: 'add' }
          }
          tintColor={c.acento}
          size={22}
        />
      </Pressable>
    );
  };

  return (
    <>
      <Text accessibilityRole="header" style={[texto.encabezado, { color: c.texto }]}>
        Estudio
      </Text>
      <View style={styles.fila}>
        <View style={styles.textos}>
          <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Palabras nuevas por día</Text>
          <Text style={[texto.nota, { color: c.textoSuave }]}>
            {p.nuevasPorDia === 0
              ? 'Ninguna: solo repasas lo que ya empezaste.'
              : 'Las que entran en tu sesión de cada día. Los repasos salen siempre.'}
          </Text>
        </View>
        {paso(-1)}
        <Text
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${p.nuevasPorDia} palabras nuevas por día`}
          style={[texto.encabezado, styles.cifra, { color: c.texto }]}>
          {p.nuevasPorDia}
        </Text>
        {paso(1)}
      </View>

      <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Solo fichas empieza en</Text>
      {opciones(DIRECCIONES, p.direccion, (v) => cambiar('direccion', v))}

      <View style={[styles.separador, { backgroundColor: c.separador }]} />
      <Text accessibilityRole="header" style={[texto.encabezado, { color: c.texto }]}>
        Apariencia
      </Text>
      <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Tema</Text>
      {opciones(TEMAS, p.tema, (v) => cambiar('tema', v))}
      <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Movimiento</Text>
      {opciones(MOVIMIENTOS, p.movimiento, (v) => cambiar('movimiento', v))}
      <Text style={[texto.nota, { color: c.textoSuave }]}>
        Reducido: las fichas se voltean con un fundido suave, sin giros ni rebotes, y las listas
        aparecen sin deslizarse.
      </Text>
      {fallo ? (
        <Text style={[texto.nota, { color: c.otraVez }]}>No se pudo guardar el cambio.</Text>
      ) : null}
      <View style={[styles.separador, { backgroundColor: c.separador }]} />
    </>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  textos: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
  cifra: { minWidth: 32, textAlign: 'center' },
  paso: {
    width: tamanos.toque,
    height: tamanos.toque,
    borderRadius: radios.boton,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separador: { height: StyleSheet.hairlineWidth, marginVertical: espacio[4] },
  presionado: { transform: [{ scale: escalaPresion }] },
});
