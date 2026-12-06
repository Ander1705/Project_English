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
import { useTema } from '@/ui/tema';
import { espacio, resortes, texto, tiempos } from '@/ui/tokens';

import { Calificar } from './Calificar';
import { useMovimientoReducido } from '@/ui/movimiento';

type Props = {
  ficha: FichaSesion;
  // reconocer: inglés al frente. recordar: español al frente.
  tipo: 'reconocer' | 'recordar';
  ancho: number;
  alto: number;
  ocupado: boolean;
  onCalificar: (calificacion: Calificacion) => void;
};

// Pienso la respuesta, toco la ficha, se voltea y califico qué tan bien me la sabía.
export function EjercicioVoltear({ ficha, tipo, ancho, alto, ocupado, onCalificar }: Props) {
  const { c } = useTema();
  const reducir = useMovimientoReducido();
  const giro = useSharedValue(0);
  const [volteada, setVolteada] = useState(false);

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
            Piensa la respuesta y toca la ficha para voltearla.
          </Text>
        )}
      </View>

      {/* Siempre ocupa su lugar: si apareciera al voltear, la ficha (que está centrada) saltaría hacia arriba. */}
      <Animated.View
        accessibilityElementsHidden={!volteada}
        importantForAccessibility={volteada ? 'auto' : 'no-hide-descendants'}
        style={[
          styles.calificar,
          { opacity: volteada ? 1 : 0, pointerEvents: volteada ? 'auto' : 'none' },
        ]}>
        <Calificar onElegir={onCalificar} deshabilitado={ocupado || !volteada} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  columna: { alignItems: 'center', gap: espacio[4], alignSelf: 'stretch' },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], alignSelf: 'stretch' },
  pista: { flex: 1 },
  calificar: {
    alignSelf: 'stretch',
    transitionProperty: 'opacity',
    transitionDuration: tiempos.rapido,
  },
});
