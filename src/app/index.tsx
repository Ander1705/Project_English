import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Cartulina } from '@/ui/Cartulina';
import { useTema } from '@/ui/tema';
import { espacio, resortes, texto } from '@/ui/tokens';

const entrada = FadeInDown.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);

// Pantalla provisional de la Fase 0: muestra la dirección Cartulina hasta que exista Inicio.
export default function Inicio() {
  const { c } = useTema();
  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Text style={[texto.titulo, { color: c.texto }]}>Eco</Text>
      <Animated.View entering={entrada}>
        <Cartulina cabecera={<Text style={[texto.etiqueta, { color: c.textoSuave }]}>Inglés</Text>}>
          <Text style={[texto.palabraGrande, { color: c.texto }]}>echo</Text>
          <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>eco</Text>
          <Text style={[texto.ejemplo, { color: c.texto }]}>Listen, repeat, remember.</Text>
          <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
            Escucha, repite, recuerda.
          </Text>
        </Cartulina>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5], paddingTop: espacio[6], gap: espacio[5] },
});
