import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTema } from './tema';
import { escalaPresion, espacio, radios, tamanos, texto } from './tokens';

type Props = { titulo: string; derecha?: ReactNode };

// Fila de arriba de las pantallas internas: volver, título y una acción opcional a la derecha.
export function Encabezado({ titulo, derecha }: Props) {
  const { c } = useTema();
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={styles.fila}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Volver"
        onPress={volver}
        style={({ pressed }) => [styles.boton, pressed && styles.presionado]}>
        <SymbolView
          name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
          tintColor={c.texto}
          size={24}
        />
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[texto.encabezado, styles.titulo, { color: c.texto }]}>
        {titulo}
      </Text>
      {derecha}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  titulo: { flex: 1, minWidth: 0 },
  boton: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    borderRadius: radios.boton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
