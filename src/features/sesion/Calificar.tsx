import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Calificacion } from '@/domain/srs';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

const OPCIONES: { calificacion: Calificacion; texto: string }[] = [
  { calificacion: 'otraVez', texto: 'Otra vez' },
  { calificacion: 'dificil', texto: 'Difícil' },
  { calificacion: 'bien', texto: 'Bien' },
  { calificacion: 'facil', texto: 'Fácil' },
];

type Props = {
  // La que la app propone después de revisar lo escrito; se ve rellena. Igual se puede elegir otra.
  sugerida?: Calificacion;
  onElegir: (calificacion: Calificacion) => void;
  deshabilitado?: boolean;
};

// Los cuatro botones de FSRS: qué tan bien me la sabía.
export function Calificar({ sugerida, onElegir, deshabilitado }: Props) {
  const { c } = useTema();
  return (
    <View style={styles.fila}>
      {OPCIONES.map((o) => {
        const color = c[o.calificacion];
        const rellena = sugerida === o.calificacion;
        return (
          <Pressable
            key={o.calificacion}
            accessibilityRole="button"
            accessibilityLabel={rellena ? `${o.texto}, la sugerida` : o.texto}
            accessibilityState={{ disabled: deshabilitado }}
            disabled={deshabilitado}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onElegir(o.calificacion);
            }}
            style={({ pressed }) => [
              styles.boton,
              { borderColor: color, backgroundColor: rellena ? color : c.superficie },
              pressed && styles.presionado,
            ]}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[texto.etiqueta, { color: rellena ? c.sobreCalificacion : color }]}>
              {o.texto}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', gap: espacio[2], alignSelf: 'stretch' },
  boton: {
    flex: 1,
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: espacio[1],
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
