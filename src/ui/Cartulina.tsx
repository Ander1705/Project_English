import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTema } from './tema';
import { margenFicha, radios, renglon } from './tokens';

type Props = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  // Altura de la línea roja del margen, medida desde arriba.
  margenArriba?: number;
};

// Superficie de ficha de estudio: papel con renglones azules y margen rojo.
export function Cartulina({ children, style, margenArriba = margenFicha }: Props) {
  const { c, sombra } = useTema();
  const [alto, setAlto] = useState(0);
  const renglones = Math.max(0, Math.floor((alto - margenArriba) / renglon));

  return (
    <View
      onLayout={(e) => setAlto(e.nativeEvent.layout.height)}
      style={[
        { backgroundColor: c.ficha, borderRadius: radios.ficha, boxShadow: sombra.ficha },
        style,
      ]}>
      <View pointerEvents="none" style={[styles.papel, { borderRadius: radios.ficha }]}>
        {Array.from({ length: renglones }, (_, i) => (
          <View
            key={i}
            style={[
              styles.linea,
              { top: margenArriba + (i + 1) * renglon, backgroundColor: c.linea },
            ]}
          />
        ))}
        <View style={[styles.margen, { top: margenArriba, backgroundColor: c.margen }]} />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  papel: { position: 'absolute', inset: 0, overflow: 'hidden' },
  linea: { position: 'absolute', left: 0, right: 0, height: 1 },
  margen: { position: 'absolute', left: 0, right: 0, height: 2 },
});
