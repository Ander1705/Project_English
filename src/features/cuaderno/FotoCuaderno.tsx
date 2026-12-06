import { router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorIA, MENSAJES, pedirIA } from '@/ai';
import { leerFoto } from '@/ai/prompts/leerFoto';
import { abrirDb } from '@/data/db';
import { agregarNota, buscarRepetida, indiceDeTemas } from '@/data/notas';
import { sugerirTemas } from '@/domain/temas';
import { conseguirFoto, type Foto } from '@/services/foto';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

type Leida = { en: string; es: string; ejemplo: string; repetida: boolean; marcada: boolean };

type Estado =
  | { fase: 'inicio'; aviso?: string }
  | { fase: 'leyendo' }
  | { fase: 'lista'; palabras: Leida[] }
  | { fase: 'error'; error: ErrorIA | null }
  | { fase: 'guardado'; cuantas: number };

const entrada = (orden: number) =>
  FadeInDown.delay(tiempos.escalonado * Math.min(orden, 8))
    .springify(resortes.entrada.duration)
    .dampingRatio(resortes.entrada.dampingRatio);

// Foto del cuaderno (tarea 3.5): la IA lee mi letra y propone las palabras; yo marco cuáles guardo.
export function FotoCuaderno() {
  const { c } = useTema();
  const [foto, setFoto] = useState<Foto | null>(null);
  const [estado, setEstado] = useState<Estado>({ fase: 'inicio' });
  const [guardando, setGuardando] = useState(false);

  const leer = async (f: Foto) => {
    setEstado({ fase: 'leyendo' });
    try {
      const { palabras } = await pedirIA(leerFoto, undefined, {
        base64: f.base64,
        tipo: 'image/jpeg',
      });
      const db = await abrirDb();
      const lista: Leida[] = [];
      for (const p of palabras) {
        // La IA a veces repite una palabra que aparece dos veces en la hoja.
        if (lista.some((l) => l.en.toLowerCase() === p.en.toLowerCase())) continue;
        const repetida = (await buscarRepetida(db, p.en)) !== null;
        lista.push({ ...p, repetida, marcada: !repetida });
      }
      setEstado({ fase: 'lista', palabras: lista });
    } catch (e) {
      setEstado({ fase: 'error', error: e instanceof ErrorIA ? e : null });
    }
  };

  const tomar = async (origen: 'camara' | 'galeria') => {
    const f = await conseguirFoto(origen).catch(() => null);
    if (f === 'sin-permiso') {
      setEstado({
        fase: 'inicio',
        aviso: 'Para tomar la foto, permite usar la cámara en los ajustes del celular.',
      });
      return;
    }
    if (!f) return;
    setFoto(f);
    void leer(f);
  };

  const alternar = (i: number) =>
    setEstado((e) =>
      e.fase === 'lista'
        ? {
            ...e,
            palabras: e.palabras.map((p, j) => (j === i ? { ...p, marcada: !p.marcada } : p)),
          }
        : e,
    );

  const guardar = async (palabras: Leida[]) => {
    const elegidas = palabras.filter((p) => p.marcada);
    if (elegidas.length === 0) return;
    setGuardando(true);
    try {
      const db = await abrirDb();
      const indice = await indiceDeTemas(db);
      for (const p of elegidas) {
        const s = sugerirTemas(p.en, p.es, indice);
        await agregarNota(
          db,
          {
            en: p.en,
            es: p.es,
            example: p.ejemplo || null,
            comment: null,
            level: 'A1',
            temas: [...s.vocabulario.slice(0, 1), ...s.gramatica],
          },
          Date.now(),
        );
      }
      setEstado({ fase: 'guardado', cuantas: elegidas.length });
    } catch {
      setEstado({ fase: 'error', error: null });
    } finally {
      setGuardando(false);
    }
  };

  const boton = (etiqueta: string, alTocar: () => void, principal = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={alTocar}
      style={({ pressed }) => [
        styles.boton,
        principal
          ? { backgroundColor: c.acento }
          : { backgroundColor: c.superficie, borderColor: c.borde, borderWidth: 1 },
        pressed && styles.presionado,
      ]}>
      <Text style={[texto.boton, { color: principal ? c.sobreAcento : c.acento }]}>{etiqueta}</Text>
    </Pressable>
  );

  const elegirFoto = (
    <>
      {boton('Tomar foto', () => void tomar('camara'), true)}
      {boton('Elegir de la galería', () => void tomar('galeria'))}
    </>
  );

  let cuerpo;
  if (estado.fase === 'inicio') {
    cuerpo = (
      <>
        <Text style={[texto.cuerpo, { color: c.texto }]}>
          Toma una foto de la hoja donde anotaste las palabras de la clase. La IA lee tu letra y te
          propone las palabras; tú eliges cuáles guardar.
        </Text>
        <Text style={[texto.nota, { color: c.textoSuave }]}>
          Que la hoja salga derecha, con buena luz y sin sombras.
        </Text>
        {estado.aviso ? (
          <Text accessibilityLiveRegion="polite" style={[texto.nota, { color: c.otraVez }]}>
            {estado.aviso}
          </Text>
        ) : null}
        {elegirFoto}
      </>
    );
  } else if (estado.fase === 'leyendo') {
    cuerpo = (
      <View style={styles.fila} accessibilityLiveRegion="polite">
        <ActivityIndicator color={c.acento} />
        <Text style={[texto.cuerpo, { color: c.textoSuave }]}>Leyendo tu cuaderno…</Text>
      </View>
    );
  } else if (estado.fase === 'error') {
    const sinClave = estado.error?.motivo === 'sin-clave';
    cuerpo = (
      <>
        <Text accessibilityLiveRegion="polite" style={[texto.cuerpo, { color: c.texto }]}>
          {estado.error?.message ?? MENSAJES.red}
        </Text>
        {sinClave
          ? boton('Ir a Ajustes', () => router.push('/ajustes'), true)
          : foto
            ? boton('Intentar otra vez', () => void leer(foto), true)
            : null}
        {boton('Otra foto', () => setEstado({ fase: 'inicio' }))}
      </>
    );
  } else if (estado.fase === 'guardado') {
    cuerpo = (
      <>
        <Text accessibilityLiveRegion="polite" style={[texto.cuerpoFuerte, { color: c.facil }]}>
          {estado.cuantas === 1
            ? 'Guardaste 1 palabra en tu cuaderno.'
            : `Guardaste ${estado.cuantas} palabras en tu cuaderno.`}
        </Text>
        {boton('Ver mi cuaderno', () => router.back(), true)}
        {boton('Otra foto', () => setEstado({ fase: 'inicio' }))}
      </>
    );
  } else {
    const { palabras } = estado;
    const marcadas = palabras.filter((p) => p.marcada).length;
    cuerpo =
      palabras.length === 0 ? (
        <>
          <Text style={[texto.cuerpo, { color: c.texto }]}>
            No encontré palabras en inglés en esta foto. Prueba con más luz o más cerca de la hoja.
          </Text>
          {elegirFoto}
        </>
      ) : (
        <>
          <Text style={[texto.cuerpo, { color: c.texto }]}>
            Revisa lo que leí. Toca una palabra para quitarla o volver a marcarla.
          </Text>
          {palabras.map((p, i) => (
            <Animated.View key={`${p.en}-${i}`} entering={entrada(i)}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: p.marcada }}
                onPress={() => alternar(i)}
                style={({ pressed }) => [
                  styles.tarjeta,
                  {
                    backgroundColor: p.marcada ? c.acentoSuave : c.superficie,
                    borderColor: p.marcada ? c.acento : c.borde,
                  },
                  pressed && styles.presionado,
                ]}>
                <View style={styles.fila}>
                  <Text style={[texto.cuerpoFuerte, styles.flex, { color: c.texto }]}>{p.en}</Text>
                  <Text style={[texto.etiqueta, { color: p.marcada ? c.acento : c.textoSuave }]}>
                    {p.marcada ? '✓ Guardar' : 'No guardar'}
                  </Text>
                </View>
                <Text style={[texto.cuerpo, { color: c.texto }]}>{p.es}</Text>
                {p.ejemplo ? (
                  <Text style={[texto.ejemplo, { color: c.textoSuave }]}>{p.ejemplo}</Text>
                ) : null}
                {p.repetida ? (
                  <Text style={[texto.nota, { color: c.dificil }]}>Ya está en tu cuaderno.</Text>
                ) : null}
              </Pressable>
            </Animated.View>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: marcadas === 0 || guardando, busy: guardando }}
            disabled={marcadas === 0 || guardando}
            onPress={() => void guardar(palabras)}
            style={({ pressed }) => [
              styles.boton,
              { backgroundColor: marcadas > 0 ? c.acento : c.pista },
              pressed && styles.presionado,
            ]}>
            <Text style={[texto.boton, { color: marcadas > 0 ? c.sobreAcento : c.textoSuave }]}>
              {guardando
                ? 'Guardando…'
                : marcadas === 1
                  ? 'Guardar 1 palabra'
                  : `Guardar ${marcadas} palabras`}
            </Text>
          </Pressable>
          {boton('Otra foto', () => setEstado({ fase: 'inicio' }))}
        </>
      );
  }

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado titulo="Foto del cuaderno" />
      <ScrollView contentContainerStyle={styles.contenido}>
        {foto && estado.fase !== 'inicio' ? (
          <Image
            source={{ uri: foto.uri }}
            accessibilityLabel="La foto de tu cuaderno"
            resizeMode="cover"
            style={[styles.miniatura, { borderColor: c.borde }]}
          />
        ) : null}
        {cuerpo}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5] },
  contenido: { gap: espacio[4], paddingTop: espacio[4], paddingBottom: espacio[10] },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  flex: { flex: 1, minWidth: 0 },
  miniatura: { height: 160, borderRadius: radios.tarjeta, borderWidth: 1 },
  tarjeta: { borderRadius: radios.tarjeta, borderWidth: 1, padding: espacio[4], gap: espacio[1] },
  boton: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    paddingHorizontal: espacio[5],
    justifyContent: 'center',
    alignItems: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
