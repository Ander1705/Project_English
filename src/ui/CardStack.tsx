import * as Haptics from 'expo-haptics';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDecay,
  withSpring,
  ReduceMotion,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { type CaraFicha, Flashcard } from './Flashcard';
import { useTema } from './tema';
import {
  deslizar,
  escalaPresion,
  espacio,
  pila,
  radios,
  resortes,
  tamanos,
  texto,
  tiempos,
} from './tokens';
import { useMovimientoReducido } from './movimiento';

export type { CaraFicha } from './Flashcard';
export type DatosFicha = { id: string; frente: CaraFicha; reverso: CaraFicha };
export type Lado = 'izquierda' | 'derecha';

type Props = {
  fichas: DatosFicha[];
  // Una vez por ficha, en el momento en que se decide que se va (al soltar o al tocar un botón).
  onPasar: (id: string, lado: Lado) => void;
  // true: derecha = "Me la sabía", izquierda = "No me la sabía". false: los dos lados solo pasan.
  calificar: boolean;
  // Lo que se ve cuando ya no quedan fichas.
  vacio?: ReactNode;
  // Alto disponible para la pila y sus botones; sin él, la ficha usa hasta el 55 % de la pantalla.
  altoMaximo?: number;
  // Botón que va al principio de la fila de botones (por ejemplo, Escuchar).
  accionExtra?: ReactNode;
};

const ANCHO_MAXIMO = 440;
const PROPORCION_ALTO = 1.25;
const FRACCION_ALTO_PANTALLA = 0.55;
const ACTIVACION_PAN_X = 10;
const FACTOR_SALIDA = 1.5;
const ESCALA_PULSO = 0.97;

function iniciarSalidaUI(
  lado: Lado,
  vx: number,
  vy: number,
  fuera: number,
  totalFichas: number,
  reducirMovimiento: boolean,
  saliendo: SharedValue<boolean>,
  gestosHabilitados: SharedValue<boolean>,
  indiceUI: SharedValue<number>,
  tx: SharedValue<number>,
  ty: SharedValue<number>,
  opacidadSalida: SharedValue<number>,
): number | null {
  'worklet';
  if (saliendo.get() || indiceUI.get() >= totalFichas) {
    return null;
  }
  const idxActual = indiceUI.get();
  saliendo.set(true);
  gestosHabilitados.set(false);

  // reduceMotion Never en las ramas reducidas: si no, Reanimated salta al final y el fundido no se ve.
  if (reducirMovimiento) {
    opacidadSalida.set(
      withTiming(0, { duration: tiempos.rapido, reduceMotion: ReduceMotion.Never }),
    );
    return idxActual;
  }

  const signo = lado === 'derecha' ? 1 : -1;
  tx.set(
    withSpring(signo * FACTOR_SALIDA * fuera, {
      ...resortes.salida,
      velocity: vx,
    }),
  );
  ty.set(withDecay({ velocity: vy }));
  return idxActual;
}

function SelloCalificacion({
  posicion,
  indiceUI,
  tx,
  ancho,
}: {
  posicion: number;
  indiceUI: SharedValue<number>;
  tx: SharedValue<number>;
  ancho: number;
}) {
  const { c } = useTema();

  const estiloIzquierda = useAnimatedStyle(() => {
    const esTop = Math.abs(posicion - indiceUI.get()) < 0.5;
    const actual = tx.get();
    if (!esTop || actual >= 0) {
      return { opacity: 0 };
    }
    return {
      opacity: Math.min(1, -actual / (deslizar.umbral * ancho)),
    };
  });

  const estiloDerecha = useAnimatedStyle(() => {
    const esTop = Math.abs(posicion - indiceUI.get()) < 0.5;
    const actual = tx.get();
    if (!esTop || actual <= 0) {
      return { opacity: 0 };
    }
    return {
      opacity: Math.min(1, actual / (deslizar.umbral * ancho)),
    };
  });

  return (
    <View pointerEvents="none" style={styles.selloPila}>
      <Animated.Text style={[texto.etiqueta, { color: c.otraVez }, estiloIzquierda]}>
        No me la sabía
      </Animated.Text>
      <Animated.Text
        style={[texto.etiqueta, styles.selloSuperpuesto, { color: c.facil }, estiloDerecha]}>
        Me la sabía
      </Animated.Text>
    </View>
  );
}

type PropsFichaEnPila = {
  ficha: DatosFicha;
  posicion: number;
  esArriba: boolean;
  caraReverso: boolean;
  calificar: boolean;
  ancho: number;
  alto: number;
  reducirMovimiento: boolean;
  indiceUI: SharedValue<number>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  giro: SharedValue<number>;
  pulsoCima: SharedValue<number>;
  opacidadSalida: SharedValue<number>;
  alVoltearDesdeA11y: () => void;
};

function FichaEnPila({
  ficha,
  posicion,
  esArriba,
  caraReverso,
  calificar,
  ancho,
  alto,
  reducirMovimiento,
  indiceUI,
  tx,
  ty,
  giro,
  pulsoCima,
  opacidadSalida,
  alVoltearDesdeA11y,
}: PropsFichaEnPila) {
  const { c } = useTema();
  // Las fichas nuevas que entran al fondo de la pila aparecen suavemente.
  const entraAlFondo = posicion >= pila.visibles;
  const opacidadEntrada = useSharedValue(entraAlFondo ? 0 : 1);

  useEffect(() => {
    if (!entraAlFondo) return;
    opacidadEntrada.set(
      reducirMovimiento
        ? withTiming(1, { duration: tiempos.rapido, reduceMotion: ReduceMotion.Never })
        : withSpring(1, resortes.entrada),
    );
  }, [entraAlFondo, opacidadEntrada, reducirMovimiento]);

  const giroPropio = useDerivedValue(() =>
    Math.abs(posicion - indiceUI.get()) < 0.5 ? giro.get() : 0,
  );

  const pilaStyle = useAnimatedStyle(() => {
    const nivel = posicion - indiceUI.get();
    if (nivel < -0.5) {
      return {
        opacity: 0,
        transform: [{ translateY: 0 }, { scale: 1 }],
      };
    }
    const entrada = Math.min(1, opacidadEntrada.get());
    if (nivel < 0.5) {
      return {
        opacity: entrada * (reducirMovimiento ? opacidadSalida.get() : 1),
        transform: [{ translateY: 0 }, { scale: 1 }],
      };
    }
    const avanceX = Math.min(1, Math.abs(tx.get()) / (deslizar.umbral * ancho));
    const avance = reducirMovimiento ? Math.max(avanceX, 1 - opacidadSalida.get()) : avanceX;
    const nivelEfectivo = Math.max(0, nivel - avance);
    return {
      opacity: entrada,
      transform: [
        { translateY: nivelEfectivo * pila.bajada },
        { scale: 1 - nivelEfectivo * pila.escala },
      ],
    };
  });

  const arrastreStyle = useAnimatedStyle(() => {
    const nivel = posicion - indiceUI.get();
    if (nivel < -0.5 || nivel >= 0.5) {
      return { transform: [] };
    }
    const txActual = tx.get();
    const tyActual = ty.get();
    const rotacion = reducirMovimiento
      ? 0
      : interpolate(txActual, [-ancho, 0, ancho], [-deslizar.inclinacion, 0, deslizar.inclinacion]);
    const pulso = reducirMovimiento ? 1 : pulsoCima.get();
    return {
      transform: [
        { translateX: txActual },
        { translateY: tyActual },
        { rotateZ: `${rotacion}deg` },
        { scale: pulso },
      ],
    };
  });

  // Se usan dos capas con color fijo para animar únicamente opacidad.
  const tinteDerechaStyle = useAnimatedStyle(() => {
    if (!calificar || Math.abs(posicion - indiceUI.get()) >= 0.5) {
      return { opacity: 0 };
    }
    const actual = tx.get();
    if (actual <= 0) {
      return { opacity: 0 };
    }
    const avance = Math.min(1, actual / (deslizar.umbral * ancho));
    return { opacity: avance * deslizar.tinte };
  });

  const tinteIzquierdaStyle = useAnimatedStyle(() => {
    if (!calificar || Math.abs(posicion - indiceUI.get()) >= 0.5) {
      return { opacity: 0 };
    }
    const actual = tx.get();
    if (actual >= 0) {
      return { opacity: 0 };
    }
    const avance = Math.min(1, -actual / (deslizar.umbral * ancho));
    return { opacity: avance * deslizar.tinte };
  });

  const caraVisible = caraReverso ? ficha.reverso : ficha.frente;

  return (
    <Animated.View
      style={[
        styles.capaPila,
        { width: ancho, height: alto, transformOrigin: 'center bottom' },
        pilaStyle,
      ]}>
      <Animated.View
        accessible={esArriba}
        accessibilityRole={esArriba ? 'button' : undefined}
        accessibilityLabel={esArriba ? `${caraVisible.idioma}: ${caraVisible.texto}` : undefined}
        accessibilityHint={esArriba ? 'Toca dos veces para voltear la ficha' : undefined}
        accessibilityActions={esArriba ? [{ name: 'activate' }] : undefined}
        onAccessibilityAction={
          esArriba
            ? (e) => {
                if (e.nativeEvent.actionName === 'activate') {
                  alVoltearDesdeA11y();
                }
              }
            : undefined
        }
        importantForAccessibility={esArriba ? 'yes' : 'no-hide-descendants'}
        accessibilityElementsHidden={!esArriba}
        style={[styles.fichaContenedor, arrastreStyle]}>
        <Flashcard
          frente={ficha.frente}
          reverso={ficha.reverso}
          giro={giroPropio}
          ancho={ancho}
          alto={alto}
          reducirMovimiento={reducirMovimiento}
          cabeceraDerecha={
            calificar ? (
              <SelloCalificacion posicion={posicion} indiceUI={indiceUI} tx={tx} ancho={ancho} />
            ) : undefined
          }
        />
        {calificar ? (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.tinte, { backgroundColor: c.facil }, tinteDerechaStyle]}
            />
            <Animated.View
              pointerEvents="none"
              style={[styles.tinte, { backgroundColor: c.otraVez }, tinteIzquierdaStyle]}
            />
          </>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

// Pila interactiva de fichas con volteo 3D, arrastre continuo y botones accesibles.
export function CardStack({ fichas, onPasar, calificar, vacio, altoMaximo, accionExtra }: Props) {
  const { c } = useTema();
  const reducirMovimiento = useMovimientoReducido();
  const { width: anchoPantalla, height: altoPantalla } = useWindowDimensions();
  // Los botones crecen con la letra grande: se miden para que la ficha ceda ese espacio.
  const [altoBotones, setAltoBotones] = useState<number>(tamanos.toque);

  const ancho = Math.min(anchoPantalla - 2 * espacio[5], ANCHO_MAXIMO);
  const altoLibre =
    altoMaximo === undefined
      ? altoPantalla * FRACCION_ALTO_PANTALLA
      : altoMaximo - (pila.visibles - 1) * pila.bajada - espacio[6] - altoBotones;
  const alto = Math.min(ancho * PROPORCION_ALTO, altoLibre);
  const altoPila = alto + (pila.visibles - 1) * pila.bajada;
  // Desde aquí la ficha ya no se ve: media pantalla + media ficha + lo que asoma una esquina al inclinarse.
  const fuera = (anchoPantalla + ancho) / 2 + alto / 4;

  const [indice, setIndice] = useState(0);
  const [caraReverso, setCaraReverso] = useState(false);
  const ultimoIdxPasadoRef = useRef(-1);

  const totalFichas = fichas.length;

  const indiceUI = useSharedValue(0);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const inicioX = useSharedValue(0);
  const inicioY = useSharedValue(0);
  const giro = useSharedValue(0);
  const objetivoGiro = useSharedValue(0);
  const pulsoCima = useSharedValue(1);
  const opacidadSalida = useSharedValue(1);
  const saliendo = useSharedValue(false);
  const gestosHabilitados = useSharedValue(totalFichas > 0);

  const vibrarSeleccion = () => {
    Haptics.selectionAsync();
  };

  const alVoltear = (reversoVisible: boolean) => {
    Haptics.selectionAsync();
    setCaraReverso(reversoVisible);
  };

  const notificarSalida = (idx: number, lado: Lado) => {
    const ficha = fichas[idx];
    if (!ficha || ultimoIdxPasadoRef.current === idx) return;
    ultimoIdxPasadoRef.current = idx;

    if (calificar) {
      if (lado === 'derecha') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }

    onPasar(ficha.id, lado);
  };

  const sincronizarIndice = (nuevoIndice: number) => {
    setIndice(nuevoIndice);
    setCaraReverso(false);
  };

  useAnimatedReaction(
    () => {
      if (!calificar || saliendo.get()) return false;
      return Math.abs(tx.get()) >= deslizar.umbral * ancho;
    },
    (cruzado, anterior) => {
      if (cruzado && anterior === false) {
        scheduleOnRN(vibrarSeleccion);
      }
    },
    [ancho, calificar],
  );

  // Avanza la pila en el hilo de UI apenas la ficha sale de la pantalla, sin esperar al resorte.
  useAnimatedReaction(
    () =>
      saliendo.get() &&
      (reducirMovimiento ? opacidadSalida.get() <= 0 : Math.abs(tx.get()) >= fuera),
    (salio) => {
      if (!salio) return;
      const nuevoIndice = indiceUI.get() + 1;
      indiceUI.set(nuevoIndice);
      tx.set(0);
      ty.set(0);
      giro.set(0);
      objetivoGiro.set(0);
      opacidadSalida.set(1);
      saliendo.set(false);
      gestosHabilitados.set(nuevoIndice < totalFichas);
      if (!reducirMovimiento && nuevoIndice < totalFichas) {
        pulsoCima.set(ESCALA_PULSO);
        pulsoCima.set(withSpring(1, resortes.rebote));
      }
      scheduleOnRN(sincronizarIndice, nuevoIndice);
    },
    [fuera, reducirMovimiento, totalFichas],
  );

  const pan = usePanGesture({
    enabled: gestosHabilitados,
    activeOffsetX: [-ACTIVACION_PAN_X, ACTIVACION_PAN_X],
    onActivate: () => {
      'worklet';
      if (saliendo.get()) return;
      cancelAnimation(tx);
      cancelAnimation(ty);
      inicioX.set(tx.get());
      inicioY.set(ty.get());
    },
    onUpdate: (e) => {
      'worklet';
      if (saliendo.get()) return;
      tx.set(inicioX.get() + e.translationX);
      ty.set(inicioY.get() + e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      if (saliendo.get()) return;
      if (e.canceled) {
        if (reducirMovimiento) {
          tx.set(withTiming(0, { duration: tiempos.rapido, reduceMotion: ReduceMotion.Never }));
          ty.set(withTiming(0, { duration: tiempos.rapido, reduceMotion: ReduceMotion.Never }));
        } else {
          tx.set(withSpring(0, resortes.retorno));
          ty.set(withSpring(0, resortes.retorno));
        }
        return;
      }

      const actualX = tx.get();
      const vx = e.velocityX;
      const vy = e.velocityY;
      const superaDistancia = Math.abs(actualX) > deslizar.umbral * ancho;
      const superaVelocidad = Math.abs(vx) > deslizar.velocidad;

      if (superaDistancia || superaVelocidad) {
        const esDerecha = superaVelocidad ? vx > 0 : actualX > 0;
        const lado: Lado = esDerecha ? 'derecha' : 'izquierda';
        const idx = iniciarSalidaUI(
          lado,
          vx,
          vy,
          fuera,
          totalFichas,
          reducirMovimiento,
          saliendo,
          gestosHabilitados,
          indiceUI,
          tx,
          ty,
          opacidadSalida,
        );
        if (idx !== null) {
          scheduleOnRN(notificarSalida, idx, lado);
        }
      } else if (reducirMovimiento) {
        tx.set(withTiming(0, { duration: tiempos.rapido, reduceMotion: ReduceMotion.Never }));
        ty.set(withTiming(0, { duration: tiempos.rapido, reduceMotion: ReduceMotion.Never }));
      } else {
        tx.set(withSpring(0, { ...resortes.retorno, velocity: vx }));
        ty.set(withSpring(0, { ...resortes.retorno, velocity: vy }));
      }
    },
  });

  const tap = useTapGesture({
    enabled: gestosHabilitados,
    onActivate: () => {
      'worklet';
      if (saliendo.get() || indiceUI.get() >= totalFichas) return;
      const nuevoObjetivo = objetivoGiro.get() === 0 ? 1 : 0;
      objetivoGiro.set(nuevoObjetivo);
      if (reducirMovimiento) {
        giro.set(
          withTiming(nuevoObjetivo, { duration: tiempos.normal, reduceMotion: ReduceMotion.Never }),
        );
      } else {
        giro.set(withSpring(nuevoObjetivo, resortes.volteo));
      }
      scheduleOnRN(alVoltear, nuevoObjetivo === 1);
    },
  });

  const gesto = useExclusiveGestures(pan, tap);

  const alVoltearDesdeA11y = () => {
    scheduleOnUI(() => {
      'worklet';
      if (saliendo.get() || indiceUI.get() >= totalFichas) return;
      const nuevoObjetivo = objetivoGiro.get() === 0 ? 1 : 0;
      objetivoGiro.set(nuevoObjetivo);
      if (reducirMovimiento) {
        giro.set(
          withTiming(nuevoObjetivo, { duration: tiempos.normal, reduceMotion: ReduceMotion.Never }),
        );
      } else {
        giro.set(withSpring(nuevoObjetivo, resortes.volteo));
      }
      scheduleOnRN(alVoltear, nuevoObjetivo === 1);
    });
  };

  const alPresionarBoton = (lado: Lado) => {
    scheduleOnUI(() => {
      'worklet';
      const idx = iniciarSalidaUI(
        lado,
        0,
        0,
        fuera,
        totalFichas,
        reducirMovimiento,
        saliendo,
        gestosHabilitados,
        indiceUI,
        tx,
        ty,
        opacidadSalida,
      );
      if (idx !== null) {
        scheduleOnRN(notificarSalida, idx, lado);
      }
    });
  };

  if (indice >= totalFichas) {
    return <View style={styles.vacioContenedor}>{vacio ?? null}</View>;
  }

  const visibles = fichas.slice(indice, indice + pila.visibles);
  const ordenPintado = visibles
    .map((ficha, desplazamiento) => ({
      ficha,
      posicion: indice + desplazamiento,
    }))
    .reverse();

  return (
    <View style={styles.raiz}>
      <GestureDetector gesture={gesto}>
        <View style={[styles.pila, { width: ancho, height: altoPila }]}>
          {ordenPintado.map(({ ficha, posicion }) => (
            <FichaEnPila
              key={ficha.id}
              ficha={ficha}
              posicion={posicion}
              esArriba={posicion === indice}
              caraReverso={posicion === indice ? caraReverso : false}
              calificar={calificar}
              ancho={ancho}
              alto={alto}
              reducirMovimiento={reducirMovimiento}
              indiceUI={indiceUI}
              tx={tx}
              ty={ty}
              giro={giro}
              pulsoCima={pulsoCima}
              opacidadSalida={opacidadSalida}
              alVoltearDesdeA11y={alVoltearDesdeA11y}
            />
          ))}
        </View>
      </GestureDetector>

      {calificar ? (
        <View
          onLayout={(e) => setAltoBotones(e.nativeEvent.layout.height)}
          style={[styles.filaBotones, { width: ancho }]}>
          {accionExtra}
          <Pressable
            accessibilityRole="button"
            onPress={() => alPresionarBoton('izquierda')}
            style={({ pressed }) => [
              styles.boton,
              styles.botonCalificar,
              { backgroundColor: c.superficie, borderColor: c.borde },
              pressed && !reducirMovimiento && styles.botonPresionado,
            ]}>
            <Text style={[texto.boton, styles.textoBoton, { color: c.otraVez }]}>
              No me la sabía
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => alPresionarBoton('derecha')}
            style={({ pressed }) => [
              styles.boton,
              styles.botonCalificar,
              { backgroundColor: c.superficie, borderColor: c.borde },
              pressed && !reducirMovimiento && styles.botonPresionado,
            ]}>
            <Text style={[texto.boton, styles.textoBoton, { color: c.facil }]}>Me la sabía</Text>
          </Pressable>
        </View>
      ) : (
        <View
          onLayout={(e) => setAltoBotones(e.nativeEvent.layout.height)}
          style={[styles.filaBotones, { width: ancho }]}>
          {accionExtra}
          <Pressable
            accessibilityRole="button"
            onPress={() => alPresionarBoton('derecha')}
            style={({ pressed }) => [
              styles.boton,
              styles.botonSiguiente,
              { backgroundColor: c.acento },
              pressed && !reducirMovimiento && styles.botonPresionado,
            ]}>
            <Text style={[texto.boton, styles.textoBoton, { color: c.sobreAcento }]}>
              Siguiente
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    alignItems: 'center',
    gap: espacio[6],
  },
  pila: {
    position: 'relative',
  },
  capaPila: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  fichaContenedor: {
    flex: 1,
  },
  tinte: {
    position: 'absolute',
    inset: 0,
    borderRadius: radios.ficha,
  },
  selloPila: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  selloSuperpuesto: {
    position: 'absolute',
    right: 0,
  },
  filaBotones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espacio[3],
  },
  boton: {
    minHeight: tamanos.toque,
    borderRadius: radios.boton,
    paddingHorizontal: espacio[4],
    paddingVertical: espacio[3],
    justifyContent: 'center',
    alignItems: 'center',
  },
  botonCalificar: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
  },
  botonSiguiente: {
    flex: 1,
  },
  botonPresionado: {
    transform: [{ scale: escalaPresion }],
  },
  textoBoton: {
    textAlign: 'center',
  },
  vacioContenedor: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: espacio[8],
  },
});
