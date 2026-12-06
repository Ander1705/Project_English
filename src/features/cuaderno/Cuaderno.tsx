import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { FiltroNotas } from '@/data/fichas';
import { abrirDb } from '@/data/db';
import { listarCuaderno, type FilaCuaderno } from '@/data/notas';
import { ETAPA_MAXIMA, NOMBRES_ETAPA } from '@/domain/ladder';
import { Chip } from '@/ui/Chip';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

type Vista = 'todas' | 'mias' | 'palabras' | 'frases';
const VISTAS: Record<Vista, { texto: string; filtro: FiltroNotas }> = {
  todas: { texto: 'Todas', filtro: {} },
  mias: { texto: 'Mías', filtro: { soloMias: true } },
  palabras: { texto: 'Palabras', filtro: { tipo: 'palabra' } },
  frases: { texto: 'Frases', filtro: { tipo: 'frase' } },
};

const agregar = (en?: string) => router.push({ pathname: '/nota', params: en ? { en } : {} });

export function Cuaderno() {
  const { c } = useTema();
  const [busqueda, setBusqueda] = useState('');
  const [vista, setVista] = useState<Vista>('todas');
  const [filas, setFilas] = useState<FilaCuaderno[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [reintentos, setReintentos] = useState(0);

  // Al volver del formulario la lista se recarga con lo que se agregó, editó o borró.
  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      abrirDb()
        .then((db) => listarCuaderno(db, { ...VISTAS[vista].filtro, busqueda }))
        .then((f) => {
          if (!vigente) return;
          setFilas(f);
          setFallo(false);
        })
        .catch(() => vigente && setFallo(true));
      return () => {
        vigente = false;
      };
      // reintentos no se lee adentro, pero cambiarlo (botón Reintentar) vuelve a pedir la lista.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [vista, busqueda, reintentos]),
  );

  let vacio: ReactNode = null;
  if (fallo) {
    vacio = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, { color: c.texto }]}>No pudimos abrir tu cuaderno.</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setReintentos((n) => n + 1)}
          style={({ pressed }) => [
            styles.boton,
            { backgroundColor: c.acento },
            pressed && styles.presionado,
          ]}>
          <Text style={[texto.boton, { color: c.sobreAcento }]}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else if (!filas) {
    vacio = <ActivityIndicator color={c.acento} style={styles.aviso} />;
  } else if (filas.length === 0) {
    const buscado = busqueda.trim();
    vacio = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, styles.centrado, { color: c.textoSuave }]}>
          {buscado
            ? `"${buscado}" no está en tu cuaderno.`
            : vista === 'mias'
              ? 'Todavía no has agregado palabras. Agrega la primera que viste en clase.'
              : 'No hay palabras aquí todavía.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => agregar(buscado || undefined)}
          style={({ pressed }) => [
            styles.boton,
            { backgroundColor: c.acento },
            pressed && styles.presionado,
          ]}>
          <Text style={[texto.boton, { color: c.sobreAcento }]}>
            {buscado ? `Agregar "${buscado}"` : 'Agregar palabra'}
          </Text>
        </Pressable>
      </View>
    );
  }

  const fila = ({ item }: { item: FilaCuaderno }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.en}, ${item.es}. Etapa ${item.stage} de ${ETAPA_MAXIMA}: ${
        NOMBRES_ETAPA[item.stage - 1]
      }.${item.temas ? ` Temas: ${item.temas}.` : ''}`}
      accessibilityHint="Abre la palabra para verla o editarla"
      onPress={() => router.push({ pathname: '/nota', params: { id: item.id } })}
      style={({ pressed }) => [
        styles.fila,
        { borderBottomColor: c.separador },
        pressed && { backgroundColor: c.acentoSuave },
      ]}>
      <View style={styles.textos}>
        <Text style={[texto.cuerpoFuerte, { color: c.texto }]} numberOfLines={2}>
          {item.en}
        </Text>
        <Text style={[texto.nota, { color: c.textoSuave }]} numberOfLines={2}>
          {item.es}
        </Text>
        {item.temas ? (
          <Text style={[texto.mini, { color: c.textoSuave }]} numberOfLines={1}>
            {item.temas}
          </Text>
        ) : null}
      </View>
      {/* La etapa de la escalera: un punto lleno por cada escalón subido. */}
      <View style={styles.puntos}>
        {Array.from({ length: ETAPA_MAXIMA }, (_, i) => (
          <View
            key={i}
            style={[styles.punto, { backgroundColor: i < item.stage ? c.acento : c.pista }]}
          />
        ))}
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado
        titulo="Mi cuaderno"
        derecha={
          <View style={styles.acciones}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Agregar palabras con una foto del cuaderno"
              onPress={() => router.push('/foto')}
              style={({ pressed }) => [
                styles.botonIcono,
                { backgroundColor: c.superficie, borderColor: c.borde, borderWidth: 1 },
                pressed && styles.presionado,
              ]}>
              <SymbolView
                name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }}
                tintColor={c.acento}
                size={22}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Agregar palabra"
              onPress={() => agregar()}
              style={({ pressed }) => [
                styles.botonIcono,
                { backgroundColor: c.acento },
                pressed && styles.presionado,
              ]}>
              <SymbolView
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                tintColor={c.sobreAcento}
                size={24}
              />
            </Pressable>
          </View>
        }
      />

      <TextInput
        value={busqueda}
        onChangeText={setBusqueda}
        placeholder="Buscar en inglés o en español"
        placeholderTextColor={c.textoSuave}
        accessibilityLabel="Buscar"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        style={[
          texto.cuerpo,
          styles.buscador,
          { color: c.texto, backgroundColor: c.superficie, borderColor: c.borde },
        ]}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        contentContainerStyle={styles.chipsContenido}>
        {(Object.keys(VISTAS) as Vista[]).map((v) => (
          <Chip
            key={v}
            etiqueta={VISTAS[v].texto}
            activo={v === vista}
            onPress={() => setVista(v)}
          />
        ))}
      </ScrollView>

      {vacio ?? (
        <FlashList
          data={filas}
          renderItem={fila}
          keyExtractor={(n) => n.id}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.lista}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5], gap: espacio[3] },
  buscador: {
    minHeight: tamanos.toque,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
  },
  chips: { flexGrow: 0, marginHorizontal: -espacio[5] },
  chipsContenido: { gap: espacio[2], paddingHorizontal: espacio[5] },
  lista: { paddingBottom: espacio[8] },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    paddingVertical: espacio[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: tamanos.toque + espacio[4],
  },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  puntos: { flexDirection: 'row', gap: 3 },
  punto: { width: 6, height: 6, borderRadius: 3 },
  aviso: { alignItems: 'center', gap: espacio[4], paddingTop: espacio[8] },
  centrado: { textAlign: 'center' },
  boton: {
    minHeight: tamanos.toque,
    borderRadius: radios.boton,
    paddingHorizontal: espacio[5],
    justifyContent: 'center',
    alignItems: 'center',
  },
  acciones: { flexDirection: 'row', gap: espacio[2] },
  botonIcono: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    borderRadius: radios.boton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
