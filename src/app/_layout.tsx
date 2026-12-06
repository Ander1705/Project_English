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
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useTema } from '@/ui/tema';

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

  useEffect(() => {
    if (listas || error) SplashScreen.hideAsync();
  }, [listas, error]);

  // El fondo nativo de la ventana también cambia, para que no se vea claro detrás en modo oscuro.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.fondo);
  }, [c.fondo]);

  // Si una fuente falla, la app sigue con la del sistema en vez de quedarse en blanco.
  if (!listas && !error) return null;

  return (
    <GestureHandlerRootView style={[styles.raiz, { backgroundColor: c.fondo }]}>
      <StatusBar style={oscuro ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.fondo } }} />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ raiz: { flex: 1 } });
