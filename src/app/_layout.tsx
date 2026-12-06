import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from '@expo-google-fonts/figtree';
import {
  Literata_400Regular,
  Literata_400Regular_Italic,
  Literata_600SemiBold,
} from '@expo-google-fonts/literata';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReducedMotionConfig, ReduceMotion } from 'react-native-reanimated';

import { preferencias } from '@/data/ajustes';
import { abrirDb } from '@/data/db';
import { aplicarMovimiento, useReducidoEnApp } from '@/ui/movimiento';
import { aplicarTema, useTema } from '@/ui/tema';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { c, oscuro } = useTema();
  const [listas, error] = useFonts({
    Literata_400Regular,
    Literata_400Regular_Italic,
    Literata_600SemiBold,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });

  const reducido = useReducidoEnApp();
  // El tema y el movimiento que elegí en Ajustes, antes de quitar la pantalla de inicio (así no
  // parpadea el tema del celular). Si la base falla, sigue con los del celular.
  const [preparada, setPreparada] = useState(false);
  useEffect(() => {
    abrirDb()
      .then(preferencias)
      .then((p) => {
        aplicarTema(p.tema);
        aplicarMovimiento(p.movimiento);
      })
      .catch(() => {})
      .finally(() => setPreparada(true));
  }, []);

  const fuentes = listas || error;
  useEffect(() => {
    if (fuentes && preparada) SplashScreen.hideAsync();
  }, [fuentes, preparada]);

  // El fondo nativo de la ventana también cambia, para que no se vea claro detrás en modo oscuro.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.fondo);
  }, [c.fondo]);

  // Si una fuente falla, la app sigue con la del sistema en vez de quedarse en blanco.
  if (!fuentes || !preparada) return null;

  return (
    <GestureHandlerRootView style={[styles.raiz, { backgroundColor: c.fondo }]}>
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      {/* Solo si lo pedí en Ajustes: si no, Reanimated ya sigue al celular. */}
      {reducido ? <ReducedMotionConfig mode={ReduceMotion.Always} /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fondo } }} />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ raiz: { flex: 1 } });
