import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { escalaPresion, resortes } from './tokens';

const PressableAnimado = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> };

// Lo que se toca se hunde un poco al apoyar el dedo y vuelve con un resorte corto al soltar.
// Corre en el hilo de la interfaz: no redibuja la pantalla. Con movimiento reducido, sin resorte.
export function Presionable({ style, onPressIn, onPressOut, ...props }: Props) {
  const escala = useSharedValue(1);
  const hundido = useAnimatedStyle(() => ({ transform: [{ scale: escala.get() }] }));
  return (
    <PressableAnimado
      {...props}
      onPressIn={(e) => {
        escala.set(withSpring(escalaPresion, resortes.presion));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        escala.set(withSpring(1, resortes.presion));
        onPressOut?.(e);
      }}
      style={[style, hundido]}
    />
  );
}
