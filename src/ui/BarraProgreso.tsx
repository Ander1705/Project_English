import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTema } from './tema';
import { tiempos } from './tokens';

// Cuánto llevo de una sesión o una prueba: solo crece, con una transición corta.
export function BarraProgreso({ hechas, total }: { hechas: number; total: number }) {
  const { c } = useTema();
  const fraccion = useSharedValue(0);
  useEffect(() => {
    fraccion.set(withTiming(total === 0 ? 0 : hechas / total, { duration: tiempos.normal }));
  }, [fraccion, hechas, total]);
  const relleno = useAnimatedStyle(() => ({ width: `${fraccion.get() * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: hechas }}
      style={[styles.pista, { backgroundColor: c.pista }]}>
      <Animated.View style={[styles.relleno, { backgroundColor: c.acento }, relleno]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pista: { height: 6, borderRadius: 3, overflow: 'hidden' },
  // Elemento sin hijos y fuera del flujo: animar su ancho no mueve nada más.
  relleno: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
});
