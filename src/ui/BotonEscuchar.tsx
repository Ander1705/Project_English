import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

import { useTema } from './tema';
import { escalaPresion, radios, tamanos } from './tokens';

type Props = {
  onPress: () => void;
  etiqueta?: string;
  pista?: string;
  // Con borde cuando va solo junto a la ficha; sin borde dentro de una fila de texto.
  conBorde?: boolean;
};

// El botón 🔊 de toda la app.
export function BotonEscuchar({
  onPress,
  etiqueta = 'Escuchar en inglés',
  pista,
  conBorde = false,
}: Props) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityHint={pista}
      onPress={onPress}
      style={({ pressed }) => [
        styles.boton,
        conBorde && [styles.borde, { backgroundColor: c.superficie, borderColor: c.borde }],
        pressed && styles.presionado,
      ]}>
      <SymbolView
        name={{ ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' }}
        tintColor={c.acento}
        size={24}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    borderRadius: radios.boton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  borde: { borderWidth: 1 },
  presionado: { transform: [{ scale: escalaPresion }] },
});
