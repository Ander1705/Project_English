import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { abrirDb } from '@/data/db';
import { listarNotas, type NotaFicha } from '@/data/fichas';
import { buscarEn, resaltar } from '@/domain/buscar';
import { callar, hablar } from '@/services/voz';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

// El texto con lo buscado pintado, para verlo de un vistazo dentro de la frase.
function Resaltado({
  valor,
  buscado,
  style,
}: {
  valor: string;
  buscado: string;
  style: StyleProp<TextStyle>;
}) {
  const { c } = useTema();
  return (
    <Text style={style}>
      {resaltar(valor, buscado).map((t, i) => (
        <Text
          key={i}
          style={t.resaltado ? { color: c.acento, backgroundColor: c.acentoSuave } : undefined}>
          {t.texto}
        </Text>
      ))}
    </Text>
  );
}

export function Buscar() {
  const { c } = useTema();
  const [notas, setNotas] = useState<NotaFicha[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [buscado, setBuscado] = useState('');

  // Se recargan al volver, por si agregué la palabra desde aquí.
  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      abrirDb()
        .then((db) => listarNotas(db))
        .then((n) => vigente && setNotas(n))
        .catch(() => vigente && setFallo(true));
      return () => {
        vigente = false;
      };
    }, []),
  );

  useEffect(() => callar, []);

  const r = buscarEn(notas ?? [], buscado);
  const limpio = buscado.trim();
  const hayAlgo = r.significa.length + r.enFrases.length + r.enEjemplos.length > 0;

  const escuchar = (frase: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Escuchar: ${frase}`}
      onPress={() => void hablar(frase)}
      hitSlop={4}
      style={({ pressed }) => [styles.botonIcono, pressed && styles.presionado]}>
      <SymbolView
        name={{ ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' }}
        tintColor={c.acento}
        size={22}
      />
    </Pressable>
  );

  const titulo = (t: string) => (
    <Text accessibilityRole="header" style={[texto.etiqueta, { color: c.textoSuave }]}>
      {t}
    </Text>
  );

  let cuerpo: ReactNode;
  if (fallo) {
    cuerpo = <Text style={[texto.cuerpo, { color: c.texto }]}>No pudimos abrir tus palabras.</Text>;
  } else if (!limpio) {
    cuerpo = (
      <Text style={[texto.cuerpo, { color: c.textoSuave }]}>
        Escribe una palabra o una frase, en inglés o en español. Te muestro qué significa y en qué
        frases la usas.
      </Text>
    );
  } else {
    cuerpo = (
      <>
        {r.significa.length > 0 ? titulo('Significa') : null}
        {r.significa.map((n) => (
          <View
            key={n.id}
            style={[styles.tarjeta, { backgroundColor: c.superficie, borderColor: c.borde }]}>
            <View style={styles.filaArriba}>
              <Text style={[texto.fraseFicha, styles.flex, { color: c.texto }]}>{n.en}</Text>
              {escuchar(n.en)}
            </View>
            <Text style={[texto.cuerpo, { color: c.texto }]}>{n.es}</Text>
            {n.example ? (
              <Resaltado
                valor={n.example}
                buscado={n.en}
                style={[texto.ejemplo, { color: c.textoSuave }]}
              />
            ) : null}
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/nota', params: { id: n.id } })}
              style={styles.enlace}>
              <Text style={[texto.etiqueta, { color: c.acento }]}>Ver en mi cuaderno</Text>
            </Pressable>
          </View>
        ))}

        {r.enFrases.length > 0 ? titulo('En frases que ya tienes') : null}
        {r.enFrases.map((n) => (
          <View key={n.id} style={[styles.fila, { borderBottomColor: c.separador }]}>
            <View style={styles.flex}>
              <Resaltado
                valor={n.en}
                buscado={buscado}
                style={[texto.cuerpoFuerte, { color: c.texto }]}
              />
              <Resaltado
                valor={n.es}
                buscado={buscado}
                style={[texto.nota, { color: c.textoSuave }]}
              />
            </View>
            {escuchar(n.en)}
          </View>
        ))}

        {r.enEjemplos.length > 0 ? titulo('En ejemplos') : null}
        {r.enEjemplos.map((n) => (
          <View key={n.id} style={[styles.fila, { borderBottomColor: c.separador }]}>
            <View style={styles.flex}>
              <Resaltado
                valor={n.example ?? ''}
                buscado={buscado}
                style={[texto.cuerpo, { color: c.texto }]}
              />
              <Text style={[texto.nota, { color: c.textoSuave }]}>{`De: ${n.en} = ${n.es}`}</Text>
            </View>
            {escuchar(n.example ?? n.en)}
          </View>
        ))}

        {r.significa.length === 0 ? (
          <View style={styles.aviso}>
            <Text style={[texto.cuerpo, { color: c.textoSuave }]}>
              {hayAlgo
                ? `"${limpio}" sola todavía no está en tus palabras.`
                : `"${limpio}" todavía no está en tus palabras ni en tus frases.`}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/nota', params: { en: limpio } })}
              style={({ pressed }) => [
                styles.boton,
                { backgroundColor: c.acento },
                pressed && styles.presionado,
              ]}>
              <Text style={[texto.boton, { color: c.sobreAcento }]}>
                {`Agregar "${limpio}" al cuaderno`}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado titulo="Buscar" />
      <TextInput
        value={buscado}
        onChangeText={setBuscado}
        autoFocus
        placeholder="about, get up, carro…"
        placeholderTextColor={c.textoSuave}
        accessibilityLabel="Palabra o frase para buscar"
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        style={[
          texto.cuerpo,
          styles.buscador,
          { color: c.texto, backgroundColor: c.superficie, borderColor: c.borde },
        ]}
      />
      <ScrollView
        contentContainerStyle={styles.contenido}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag">
        {cuerpo}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5], gap: espacio[3] },
  flex: { flex: 1, minWidth: 0 },
  buscador: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
  },
  contenido: { gap: espacio[3], paddingBottom: espacio[10] },
  tarjeta: { borderRadius: radios.tarjeta, borderWidth: 1, padding: espacio[4], gap: espacio[2] },
  filaArriba: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[2],
    paddingVertical: espacio[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  enlace: { minHeight: tamanos.toque, justifyContent: 'center' },
  aviso: { gap: espacio[3], paddingTop: espacio[3] },
  boton: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    paddingHorizontal: espacio[5],
    justifyContent: 'center',
    alignItems: 'center',
  },
  botonIcono: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
