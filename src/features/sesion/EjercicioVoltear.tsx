import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import type { FichaSesion } from '@/data/fichas';
import type { Calificacion } from '@/domain/srs';
import { hablar } from '@/services/voz';
import { Flashcard } from '@/ui/Flashcard';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

import { Calificar } from './Calificar';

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
  const reducir = useReducedMotion();
  const giro = useSharedValue(0);
  const [volteada, setVolteada] = useState(false);

  const ingles = { idioma: 'Inglés', texto: ficha.en, ejemplo: ficha.example ?? undefined };
  const espanol = { idioma: 'Español', texto: ficha.es };
  const [frente, reverso] = tipo === 'reconocer' ? [ingles, espanol] : [espanol, ingles];

  const voltear = () => {
    if (volteada) return;
    setVolteada(true);
    giro.set(
      reducir ? withTiming(1, { duration: tiempos.normal }) : withSpring(1, resortes.volteo),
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Escuchar en inglés"
          onPress={() => void hablar(ficha.en)}
          style={({ pressed }) => [
            styles.botonIcono,
            { backgroundColor: c.superficie, borderColor: c.borde },
            pressed && styles.presionado,
          ]}>
          <SymbolView
            name={{ ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' }}
            tintColor={c.acento}
            size={24}
          />
        </Pressable>
        {volteada ? null : (
          <Text style={[texto.nota, styles.pista, { color: c.textoSuave }]}>
            Piensa la respuesta y toca la ficha para voltearla.
          </Text>
        )}
      </View>

      {volteada ? <Calificar onElegir={onCalificar} deshabilitado={ocupado} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  columna: { alignItems: 'center', gap: espacio[4], alignSelf: 'stretch' },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], alignSelf: 'stretch' },
  pista: { flex: 1 },
  botonIcono: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    borderRadius: tamanos.botonIcono / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
