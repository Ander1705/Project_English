import { type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { Cartulina } from './Cartulina';
import { useTema } from './tema';
import { espacio, radios, texto, volteo } from './tokens';

export type CaraFicha = { idioma: string; texto: string; ejemplo?: string };

type Props = {
  frente: CaraFicha;
  reverso: CaraFicha;
  // Progreso del volteo: 0 = frente visible, 1 = reverso visible.
  giro: SharedValue<number>;
  ancho: number;
  alto: number;
  reducirMovimiento: boolean;
  // Elemento opcional a la derecha de la cabecera (por ejemplo, el sello al arrastrar).
  cabeceraDerecha?: ReactNode;
};

// Límite para distinguir palabra corta (letra grande) de frase larga en la ficha.
const MAX_CARACTERES_PALABRA = 12;
const COLOR_SOMBRA_LUZ = '#000000';

type PropsCara = {
  cara: CaraFicha;
  cabeceraDerecha?: ReactNode;
};

function ContenidoCara({ cara, cabeceraDerecha }: PropsCara) {
  const { c } = useTema();
  const esPalabraCorta = cara.texto.length <= MAX_CARACTERES_PALABRA && !/\s/.test(cara.texto);

  return (
    <Cartulina
      style={styles.cartulina}
      cabecera={
        <View style={styles.cabecera}>
          <Text style={[texto.etiqueta, styles.idioma, { color: c.textoSuave }]}>
            {cara.idioma}
          </Text>
          {cabeceraDerecha ? <View style={styles.sello}>{cabeceraDerecha}</View> : null}
        </View>
      }>
      <Text style={[esPalabraCorta ? texto.palabraGrande : texto.fraseFicha, { color: c.texto }]}>
        {cara.texto}
      </Text>
      {cara.ejemplo ? (
        <Text style={[texto.ejemplo, { color: c.textoSuave }]} numberOfLines={3}>
          {cara.ejemplo}
        </Text>
      ) : null}
    </Cartulina>
  );
}

// Dibuja una ficha de estudio de dos caras controlada por el progreso de volteo.
export function Flashcard({
  frente,
  reverso,
  giro,
  ancho,
  alto,
  reducirMovimiento,
  cabeceraDerecha,
}: Props) {
  const elevacionStyle = useAnimatedStyle(() => {
    if (reducirMovimiento) {
      return { transform: [] };
    }
    const g = giro.get();
    const escala = interpolate(g, [0, 0.5, 1], [1, volteo.elevacion, 1], Extrapolation.CLAMP);
    const subida = interpolate(g, [0, 0.5, 1], [0, -volteo.subida, 0], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: subida }, { scale: escala }],
    };
  });

  const frenteStyle = useAnimatedStyle(() => {
    const g = giro.get();
    if (reducirMovimiento) {
      return {
        opacity: interpolate(g, [0, 1], [1, 0], Extrapolation.CLAMP),
        transform: [],
      };
    }
    return {
      // Se oculta a la mitad porque Android a veces ignora backfaceVisibility.
      opacity: g < 0.5 ? 1 : 0,
      transform: [{ perspective: volteo.perspectiva }, { rotateY: `${g * 180}deg` }],
    };
  });

  const reversoStyle = useAnimatedStyle(() => {
    const g = giro.get();
    if (reducirMovimiento) {
      return {
        opacity: interpolate(g, [0, 1], [0, 1], Extrapolation.CLAMP),
        transform: [],
      };
    }
    return {
      opacity: g < 0.5 ? 0 : 1,
      transform: [
        { perspective: volteo.perspectiva },
        // Parte desde -180° para que al completar el giro no quede en espejo.
        { rotateY: `${g * 180 - 180}deg` },
      ],
    };
  });

  const sombraFrenteStyle = useAnimatedStyle(() => {
    if (reducirMovimiento) {
      return { opacity: 0 };
    }
    return {
      opacity: interpolate(giro.get(), [0, 0.5], [0, volteo.sombra], Extrapolation.CLAMP),
    };
  });

  const sombraReversoStyle = useAnimatedStyle(() => {
    if (reducirMovimiento) {
      return { opacity: 0 };
    }
    return {
      opacity: interpolate(giro.get(), [0.5, 1], [volteo.sombra, 0], Extrapolation.CLAMP),
    };
  });

  return (
    <Animated.View style={[{ width: ancho, height: alto }, elevacionStyle]}>
      <Animated.View style={[styles.cara, frenteStyle]}>
        <ContenidoCara cara={frente} cabeceraDerecha={cabeceraDerecha} />
        <Animated.View pointerEvents="none" style={[styles.sombraLuz, sombraFrenteStyle]} />
      </Animated.View>
      <Animated.View style={[styles.cara, reversoStyle]}>
        <ContenidoCara cara={reverso} cabeceraDerecha={cabeceraDerecha} />
        <Animated.View pointerEvents="none" style={[styles.sombraLuz, sombraReversoStyle]} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cara: {
    position: 'absolute',
    inset: 0,
    backfaceVisibility: 'hidden',
  },
  cartulina: {
    flex: 1,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacio[2],
  },
  idioma: {
    flex: 1,
    minWidth: 0,
  },
  sello: {
    flexShrink: 0,
  },
  sombraLuz: {
    position: 'absolute',
    inset: 0,
    borderRadius: radios.ficha,
    backgroundColor: COLOR_SOMBRA_LUZ,
  },
});
