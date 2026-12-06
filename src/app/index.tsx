import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { abrirDb } from '@/data/db';
import { contarNotas } from '@/data/fichas';
import { Cartulina } from '@/ui/Cartulina';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

const entrada = FadeInDown.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);
// El cuaderno entra un poco después que la tarjeta principal.
const entradaSegunda = FadeInDown.delay(tiempos.escalonado * 2)
  .springify(resortes.entrada.duration)
  .dampingRatio(resortes.entrada.dampingRatio);

export default function Inicio() {
  const { c } = useTema();
  const [total, setTotal] = useState<number | null>(null);

  // Abrir la base aquí también prepara el mazo la primera vez, antes de entrar a estudiar.
  // Se vuelve a contar al regresar, por si agregué o borré palabras.
  useFocusEffect(
    useCallback(() => {
      abrirDb()
        .then(contarNotas)
        .then(setTotal)
        .catch(() => setTotal(null));
    }, []),
  );

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <View style={styles.fila}>
        <Text style={[texto.titulo, styles.titulo, { color: c.texto }]}>Eco</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ajustes"
          onPress={() => router.push('/ajustes')}
          style={({ pressed }) => [styles.botonIcono, pressed && styles.presionado]}>
          <SymbolView
            name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
            tintColor={c.textoSuave}
            size={26}
          />
        </Pressable>
      </View>
      <Text style={[texto.cuerpo, { color: c.textoSuave }]}>
        {total === null ? ' ' : `${total} palabras en tu mazo`}
      </Text>

      <Pressable
        accessibilityRole="search"
        accessibilityLabel="Buscar una palabra o frase"
        onPress={() => router.push('/buscar')}
        style={({ pressed }) => [
          styles.buscar,
          { backgroundColor: c.superficie, borderColor: c.borde },
          pressed && styles.presionado,
        ]}>
        <SymbolView
          name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
          tintColor={c.textoSuave}
          size={22}
        />
        <Text style={[texto.cuerpo, { color: c.textoSuave }]}>Buscar una palabra o frase</Text>
      </Pressable>

      <Animated.View entering={entrada}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Solo fichas"
          accessibilityHint="Abre las fichas para voltear, escuchar y repasar"
          onPress={() => router.push('/fichas')}
          style={({ pressed }) => pressed && styles.presionado}>
          <Cartulina
            cabecera={<Text style={[texto.etiqueta, { color: c.textoSuave }]}>Estudiar</Text>}>
            <Text style={[texto.fraseFicha, { color: c.texto }]}>Solo fichas</Text>
            <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
              Voltea la ficha, escúchala y repasa a tu ritmo.
            </Text>
          </Cartulina>
        </Pressable>
      </Animated.View>

      <Animated.View entering={entradaSegunda}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mi cuaderno"
          accessibilityHint="Abre tus palabras para buscarlas, editarlas o agregar más"
          onPress={() => router.push('/cuaderno')}
          style={({ pressed }) => [
            styles.tarjeta,
            { backgroundColor: c.superficie, borderColor: c.borde },
            pressed && styles.presionado,
          ]}>
          <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Mi cuaderno</Text>
          <Text style={[texto.nota, { color: c.textoSuave }]}>
            Tus palabras y frases, ordenadas por tema.
          </Text>
        </Pressable>
      </Animated.View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Agregar palabra"
        onPress={() => router.push('/nota')}
        style={({ pressed }) => [
          styles.agregar,
          { backgroundColor: c.acento },
          pressed && styles.presionado,
        ]}>
        <SymbolView
          name={{ ios: 'plus', android: 'add', web: 'add' }}
          tintColor={c.sobreAcento}
          size={22}
        />
        <Text style={[texto.boton, { color: c.sobreAcento }]}>Agregar palabra</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, padding: espacio[5], paddingTop: espacio[6], gap: espacio[4] },
  fila: { flexDirection: 'row', alignItems: 'center' },
  tarjeta: { borderRadius: radios.tarjeta, borderWidth: 1, padding: espacio[4], gap: espacio[1] },
  buscar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
  },
  // Abajo a la derecha, dentro del área segura (por eso no va con position absolute).
  agregar: {
    marginTop: 'auto',
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[2],
    minHeight: tamanos.botonGrande,
    paddingHorizontal: espacio[5],
    borderRadius: radios.pildora,
  },
  titulo: { flex: 1 },
  botonIcono: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
