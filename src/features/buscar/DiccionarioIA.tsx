import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { ErrorIA, MENSAJES, pedirIA } from '@/ai';
import { explicar, type Explicacion, type Significado } from '@/ai/prompts/explicar';
import { hablar } from '@/services/voz';
import { BotonEscuchar } from '@/ui/BotonEscuchar';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

type Estado =
  | { fase: 'quieto' }
  | { fase: 'cargando' }
  | { fase: 'listo'; datos: Explicacion }
  | { fase: 'error'; error: ErrorIA | null };

// Cada significado entra un poquito después del anterior.
const entrada = (orden: number) =>
  FadeInDown.delay(tiempos.escalonado * orden)
    .springify(resortes.entrada.duration)
    .dampingRatio(resortes.entrada.dampingRatio);

// El diccionario con IA de Buscar. Solo pide cuando lo toco: cada consulta gasta cupo.
// Buscar lo monta con key={texto}, así cambiar lo buscado lo deja limpio otra vez.
export function DiccionarioIA({ texto: buscado }: { texto: string }) {
  const { c } = useTema();
  const [estado, setEstado] = useState<Estado>({ fase: 'quieto' });

  const consultar = () => {
    setEstado({ fase: 'cargando' });
    pedirIA(explicar, buscado).then(
      (datos) => setEstado({ fase: 'listo', datos }),
      (e: unknown) => setEstado({ fase: 'error', error: e instanceof ErrorIA ? e : null }),
    );
  };

  const boton = (etiqueta: string, alTocar: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={alTocar}
      style={({ pressed }) => [
        styles.boton,
        { backgroundColor: c.superficie, borderColor: c.borde },
        pressed && styles.presionado,
      ]}>
      <Text style={[texto.boton, { color: c.acento }]}>{etiqueta}</Text>
    </Pressable>
  );

  const guardar = (s: Significado) =>
    router.push({
      pathname: '/nota',
      params: { en: s.en, es: s.es, ejemplo: s.ejemplos[0]?.en ?? '', nivel: s.nivel },
    });

  const titulo = (
    <Text accessibilityRole="header" style={[texto.etiqueta, { color: c.textoSuave }]}>
      Diccionario
    </Text>
  );

  if (estado.fase === 'quieto') {
    return (
      <View style={styles.bloque}>
        {titulo}
        {boton('Ver todos sus significados', consultar)}
        <Text style={[texto.nota, { color: c.textoSuave }]}>
          La IA te dice qué significa según el contexto, cuándo se usa y te da ejemplos.
        </Text>
      </View>
    );
  }

  if (estado.fase === 'cargando') {
    return (
      <View style={[styles.bloque, styles.fila]} accessibilityLiveRegion="polite">
        <ActivityIndicator color={c.acento} />
        <Text style={[texto.cuerpo, { color: c.textoSuave }]}>Buscando significados…</Text>
      </View>
    );
  }

  if (estado.fase === 'error') {
    const sinClave = estado.error?.motivo === 'sin-clave';
    return (
      <View style={styles.bloque}>
        {titulo}
        <Text accessibilityLiveRegion="polite" style={[texto.cuerpo, { color: c.texto }]}>
          {estado.error?.message ?? MENSAJES.red}
        </Text>
        {sinClave
          ? boton('Ir a Ajustes', () => router.push('/ajustes'))
          : boton('Intentar otra vez', consultar)}
      </View>
    );
  }

  const { significados } = estado.datos;
  return (
    <View style={styles.bloque}>
      {titulo}
      {significados.length === 0 ? (
        <Text style={[texto.cuerpo, { color: c.texto }]}>
          No encontré esa palabra. Revisa cómo se escribe.
        </Text>
      ) : null}
      {significados.map((s, i) => (
        <Animated.View
          key={`${s.en}-${s.es}-${i}`}
          entering={entrada(i)}
          style={[styles.tarjeta, { backgroundColor: c.superficie, borderColor: c.borde }]}>
          <View style={styles.fila}>
            <Text style={[texto.fraseFicha, styles.flex, { color: c.texto }]}>{s.en}</Text>
            <BotonEscuchar etiqueta={`Escuchar: ${s.en}`} onPress={() => void hablar(s.en)} />
          </View>
          <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>{s.es}</Text>
          <Text style={[texto.nota, { color: c.textoSuave }]}>
            {[s.tipo, s.nivel].filter(Boolean).join(' · ')}
          </Text>
          {s.cuando ? <Text style={[texto.cuerpo, { color: c.texto }]}>{s.cuando}</Text> : null}
          {s.ejemplos.slice(0, 2).map((ej, j) => (
            <View key={j} style={[styles.fila, styles.ejemplo]}>
              <View style={styles.flex}>
                <Text style={[texto.ejemplo, { color: c.texto }]}>{ej.en}</Text>
                <Text style={[texto.nota, { color: c.textoSuave }]}>{ej.es}</Text>
              </View>
              <BotonEscuchar etiqueta={`Escuchar: ${ej.en}`} onPress={() => void hablar(ej.en)} />
            </View>
          ))}
          <Pressable accessibilityRole="button" onPress={() => guardar(s)} style={styles.enlace}>
            <Text style={[texto.etiqueta, { color: c.acento }]}>Guardar en mi cuaderno</Text>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bloque: { gap: espacio[3], paddingTop: espacio[2] },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  flex: { flex: 1, minWidth: 0 },
  tarjeta: { borderRadius: radios.tarjeta, borderWidth: 1, padding: espacio[4], gap: espacio[2] },
  ejemplo: { paddingTop: espacio[1] },
  enlace: { minHeight: tamanos.toque, justifyContent: 'center' },
  boton: {
    minHeight: tamanos.toque,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[5],
    justifyContent: 'center',
    alignItems: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
