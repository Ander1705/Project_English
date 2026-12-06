import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { abrirDb } from '@/data/db';
import { contarNotas } from '@/data/fichas';
import { Cartulina } from '@/ui/Cartulina';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, resortes, texto } from '@/ui/tokens';

const entrada = FadeInDown.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);

export default function Inicio() {
  const { c } = useTema();
  const [total, setTotal] = useState<number | null>(null);

  // Abrir la base aquí también prepara el mazo la primera vez, antes de entrar a estudiar.
  useEffect(() => {
    abrirDb()
      .then(contarNotas)
      .then(setTotal)
      .catch(() => setTotal(null));
  }, []);

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Text style={[texto.titulo, { color: c.texto }]}>Eco</Text>
      <Text style={[texto.cuerpo, { color: c.textoSuave }]}>
        {total === null ? ' ' : `${total} palabras en tu mazo`}
      </Text>

      <Animated.View entering={entrada}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Solo fichas"
          accessibilityHint="Abre las fichas para voltear, escuchar y repasar"
          onPress={() => router.push('/fichas')}
          style={({ pressed }) => pressed && styles.presionado}>
          <Cartulina
            cabecera={<Text style={[texto.etiqueta, { color: c.textoSuave }]}>Estudiar</Text>}>
            <Text style={[texto.fraseFicha, { color: c.texto }]}>Solo fichas</Text>
            <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
              Voltea la ficha, escúchala y repasa a tu ritmo.
            </Text>
          </Cartulina>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, padding: espacio[5], paddingTop: espacio[6], gap: espacio[4] },
  presionado: { transform: [{ scale: escalaPresion }] },
});
