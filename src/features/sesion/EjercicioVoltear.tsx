import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  withSpring,
  ReduceMotion,
  withTiming,
} from 'react-native-reanimated';

import type { FichaSesion } from '@/data/fichas';
import type { Calificacion } from '@/domain/srs';
import { hablar } from '@/services/voz';
import { BotonEscuchar } from '@/ui/BotonEscuchar';
import { Flashcard } from '@/ui/Flashcard';
import { useMovimientoReducido } from '@/ui/movimiento';
import { Presionable } from '@/ui/Presionable';
import { useTema } from '@/ui/tema';
import { espacio, radios, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

import { Calificar } from './Calificar';

type Props = {
  ficha: FichaSesion;
  // reconocer: inglés al frente. recordar: español al frente.
  tipo: 'reconocer' | 'recordar';
  ancho: number;
  alto: number;
  ocupado: boolean;
  // 4 respuestas para elegir (una es la del reverso). Sin ellas, solo se toca la ficha.
  opciones?: string[];
  onCalificar: (calificacion: Calificacion) => void;
};

// Pienso la respuesta y elijo una de las opciones (o toco la ficha si no la sé): la ficha se
// voltea con la correcta y califico qué tan bien me la sabía. Si fallé, la app sugiere "Otra vez".
export function EjercicioVoltear({
  ficha,
  tipo,
  ancho,
  alto,
  ocupado,
  opciones,
  onCalificar,
}: Props) {
  const { c } = useTema();
  const reducir = useMovimientoReducido();
  const giro = useSharedValue(0);
  const [volteada, setVolteada] = useState(false);
  const [elegida, setElegida] = useState<string | null>(null);

  const ingles = { idioma: 'Inglés', texto: ficha.en, ejemplo: ficha.example ?? undefined };
  const espanol = { idioma: 'Español', texto: ficha.es };
  const [frente, reverso] = tipo === 'reconocer' ? [ingles, espanol] : [espanol, ingles];

  const voltear = () => {
    if (volteada) return;
    setVolteada(true);
    giro.set(
      reducir
        ? withTiming(1, { duration: tiempos.normal, reduceMotion: ReduceMotion.Never })
        : withSpring(1, resortes.volteo),
    );
  };

  const correcta = reverso.texto;
  const elegir = (opcion: string) => {
    if (volteada) return;
    setElegida(opcion);
    void Haptics.notificationAsync(
      opcion === correcta
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error,
    );
    voltear();
  };
  const sugerida: Calificacion | undefined =
    elegida === null ? undefined : elegida === correcta ? 'bien' : 'otraVez';

  return (
    <View style={styles.columna}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          volteada ? `${frente.texto}: ${reverso.texto}` : `${frente.texto}. ¿Qué significa?`
        }
        accessibilityHint={volteada ? undefined : 'Toca para ver la respuesta'}
        onPress={voltear}>
        <Flashcard
          frente={frente}
          reverso={reverso}
          giro={giro}
          ancho={ancho}
          alto={alto}
          reducirMovimiento={reducir}
        />
      </Pressable>

      <View style={styles.acciones}>
        <BotonEscuchar conBorde onPress={() => void hablar(ficha.en)} />
        {volteada ? null : (
          <Text style={[texto.nota, styles.pista, { color: c.textoSuave }]}>
            {opciones
              ? 'Elige qué significa. Si no la sabes, toca la ficha.'
              : 'Piensa la respuesta y toca la ficha para voltearla.'}
          </Text>
        )}
      </View>

      {opciones ? (
        <View style={styles.opciones}>
          {opciones.map((opcion) => {
            const esLaCorrecta = volteada && opcion === correcta;
            const fallada = opcion === elegida && opcion !== correcta;
            return (
              <Presionable
                key={opcion}
                accessibilityRole="button"
                accessibilityLabel={
                  esLaCorrecta ? `${opcion}, correcta` : fallada ? `${opcion}, incorrecta` : opcion
                }
                accessibilityState={{ disabled: volteada, selected: opcion === elegida }}
                disabled={volteada}
                onPress={() => elegir(opcion)}
                style={[
                  styles.opcion,
                  {
                    backgroundColor: c.superficie,
                    borderColor: esLaCorrecta ? c.facil : fallada ? c.otraVez : c.borde,
                    borderWidth: esLaCorrecta || fallada ? 2 : 1,
                    opacity: volteada && !esLaCorrecta && !fallada ? 0.55 : 1,
                  },
                ]}>
                {/* El ícono dice cuál era y cuál fallé sin depender solo del color. */}
                {esLaCorrecta || fallada ? (
                  <SymbolView
                    name={
                      esLaCorrecta
                        ? { ios: 'checkmark', android: 'check', web: 'check' }
                        : { ios: 'xmark', android: 'close', web: 'close' }
                    }
                    tintColor={esLaCorrecta ? c.facil : c.otraVez}
                    size={20}
                  />
                ) : null}
                <Text style={[texto.cuerpoFuerte, styles.textoOpcion, { color: c.texto }]}>
                  {opcion}
                </Text>
              </Presionable>
            );
          })}
        </View>
      ) : null}

      {/* Siempre ocupa su lugar: si apareciera al voltear, la ficha (que está centrada) saltaría hacia arriba. */}
      <Animated.View
        accessibilityElementsHidden={!volteada}
        importantForAccessibility={volteada ? 'auto' : 'no-hide-descendants'}
        style={[
          styles.calificar,
          { opacity: volteada ? 1 : 0, pointerEvents: volteada ? 'auto' : 'none' },
        ]}>
        <Calificar
          sugerida={sugerida}
          onElegir={onCalificar}
          deshabilitado={ocupado || !volteada}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  columna: { alignItems: 'center', gap: espacio[4], alignSelf: 'stretch' },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], alignSelf: 'stretch' },
  pista: { flex: 1 },
  // Dos por fila; si el texto es largo, la caja crece hacia abajo.
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2], alignSelf: 'stretch' },
  opcion: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: tamanos.toque,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacio[1],
    paddingHorizontal: espacio[3],
    paddingVertical: espacio[2],
    borderRadius: radios.boton,
  },
  textoOpcion: { flexShrink: 1, textAlign: 'center' },
  calificar: {
    alignSelf: 'stretch',
    transitionProperty: 'opacity',
    transitionDuration: tiempos.rapido,
  },
});
