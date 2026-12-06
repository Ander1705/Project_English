import { type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTema } from './tema';
import { espacio, margenFicha, radios, renglon } from './tokens';

// Se dibujan siempre estos renglones y el papel recorta los que sobran: así no hay que medir la ficha.
// shortcut: una cartulina de más de ~960 dp queda sin renglones abajo; subir el número si se necesita una así.
const RENGLONES = 30;

// boxShadow no se dibuja antes de Android 9: ahí un borde fino separa la ficha del fondo.
const sinSombra = Platform.OS === 'android' && Platform.Version < 28;

type Props = {
  // Lo que va encima del margen rojo (por ejemplo, el idioma). Si crece con la letra grande, el margen baja.
  cabecera?: ReactNode;
  children?: ReactNode;
  // Tamaño y posición de la ficha. Las esquinas y el relleno los pone la cartulina.
  style?: StyleProp<ViewStyle>;
};

// Superficie de ficha de estudio: papel con renglones azules y margen rojo.
// Pensada para fichas protagonistas (la pila de estudio), no para listas largas.
export function Cartulina({ cabecera, children, style }: Props) {
  const { c, sombra } = useTema();
  // El texto agranda su altura de línea con la letra del sistema; los renglones también, para seguir alineados.
  const paso = renglon * useWindowDimensions().fontScale;

  return (
    <View
      style={[
        styles.ficha,
        { backgroundColor: c.ficha, boxShadow: sombra.ficha },
        sinSombra && { borderWidth: StyleSheet.hairlineWidth, borderColor: c.borde },
        style,
      ]}>
      <View style={styles.papel}>
        <View style={[styles.cabecera, { borderBottomColor: c.margen }]}>{cabecera}</View>
        <View style={styles.cuerpo}>
          <View pointerEvents="none" style={styles.renglones}>
            {Array.from({ length: RENGLONES }, (_, i) => (
              <View
                key={i}
                style={[styles.linea, { top: (i + 1) * paso - 1, backgroundColor: c.linea }]}
              />
            ))}
          </View>
          {children}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ficha: { borderRadius: radios.ficha },
  papel: { flexGrow: 1, borderRadius: radios.ficha, overflow: 'hidden' },
  cabecera: {
    minHeight: margenFicha,
    justifyContent: 'center',
    paddingHorizontal: espacio[6],
    borderBottomWidth: 2,
  },
  cuerpo: { flexGrow: 1, paddingHorizontal: espacio[6], paddingBottom: espacio[6] },
  renglones: { position: 'absolute', inset: 0 },
  linea: { position: 'absolute', left: 0, right: 0, height: 1 },
});
