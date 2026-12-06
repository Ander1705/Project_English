import { Pressable, StyleSheet, Text } from 'react-native';

import { useTema } from './tema';
import { escalaPresion, espacio, radios, tamanos, texto } from './tokens';

type Props = {
  etiqueta: string;
  activo: boolean;
  onPress: () => void;
  // button: un filtro entre varios. checkbox: se pueden marcar varios, y el marcado lleva ✓
  // (así no depende solo del color). switch: prende o apaga algo.
  rol?: 'button' | 'checkbox' | 'switch';
};

// Pastilla para filtros y opciones; la activa se pinta con el acento.
export function Chip({ etiqueta, activo, onPress, rol = 'button' }: Props) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole={rol}
      accessibilityState={rol === 'button' ? { selected: activo } : { checked: activo }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: activo ? c.acentoSuave : c.superficie,
          borderColor: activo ? c.acento : c.borde,
        },
        pressed && styles.presionado,
      ]}>
      <Text style={[texto.etiqueta, { color: activo ? c.acento : c.textoSuave }]}>
        {rol === 'checkbox' && activo ? `✓ ${etiqueta}` : etiqueta}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: tamanos.toque,
    borderRadius: radios.pildora,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
