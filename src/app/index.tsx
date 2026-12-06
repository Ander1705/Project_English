import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cartulina } from '@/ui/Cartulina';
import { useTema } from '@/ui/tema';
import { espacio, margenFicha, renglon, texto } from '@/ui/tokens';

// Pantalla provisional de la Fase 0: muestra la dirección Cartulina hasta que exista Inicio.
export default function Inicio() {
  const { c } = useTema();
  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Text style={[texto.titulo, { color: c.texto }]}>Eco</Text>
      <Animated.View entering={FadeInDown.springify()}>
        <Cartulina style={styles.ficha}>
          <Text style={[texto.etiqueta, styles.idioma, { color: c.textoSuave }]}>Inglés</Text>
          <Text style={[texto.palabraGrande, styles.palabra, { color: c.texto }]}>echo</Text>
          <Text style={[texto.cuerpo, styles.renglon, { color: c.textoSuave }]}>eco</Text>
          <Text style={[texto.ejemplo, { color: c.texto }]}>Listen, repeat, remember.</Text>
          <Text style={[texto.cuerpo, styles.renglon, { color: c.textoSuave }]}>
            Escucha, repite, recuerda.
          </Text>
        </Cartulina>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5], paddingTop: espacio[6], gap: espacio[5] },
  // La etiqueta va encima del margen rojo y el texto empieza justo debajo, sobre los renglones.
  ficha: { paddingTop: espacio[4], paddingBottom: espacio[6], paddingHorizontal: espacio[6] },
  idioma: { marginBottom: margenFicha - espacio[4] - texto.etiqueta.lineHeight },
  palabra: { lineHeight: renglon * 2 },
  renglon: { lineHeight: renglon },
});
