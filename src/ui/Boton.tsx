import { Pressable, StyleSheet, Text } from 'react-native';

import { useTema } from './tema';
import { escalaPresion, espacio, radios, tamanos, texto } from './tokens';

type Props = {
  etiqueta: string;
  onPress: () => void;
  // principal: relleno con el acento (la acción importante). Si no, con borde.
  principal?: boolean;
  // grande: la acción de toda la pantalla. Si no, del alto mínimo para tocar.
  grande?: boolean;
  desactivado?: boolean;
};

// El botón de texto de las pantallas.
export function Boton({ etiqueta, onPress, principal, grande, desactivado }: Props) {
  const { c } = useTema();
  const fondo = desactivado ? c.pista : principal ? c.acento : c.superficie;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(desactivado) }}
      disabled={desactivado}
      onPress={onPress}
      style={({ pressed }) => [
        styles.boton,
        {
          minHeight: grande ? tamanos.botonGrande : tamanos.toque,
          backgroundColor: fondo,
          borderColor: principal || desactivado ? fondo : c.borde,
        },
        pressed && styles.presionado,
      ]}>
      <Text
        style={[
          texto.boton,
          { color: desactivado ? c.textoSuave : principal ? c.sobreAcento : c.acento },
        ]}>
        {etiqueta}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[5],
    justifyContent: 'center',
    alignItems: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
