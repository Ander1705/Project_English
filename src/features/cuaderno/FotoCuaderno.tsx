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
import { escritoDistinto, leerFoto, revisarLectura, type Lectura } from '@/ai/prompts/leerFoto';
import { abrirDb } from '@/data/db';
import { agregarNota, buscarRepetida, indiceDeTemas } from '@/data/notas';
import { sugerirTemas } from '@/domain/temas';
import { conseguirFoto, type Foto } from '@/services/foto';
import { Chip } from '@/ui/Chip';
import { Boton } from '@/ui/Boton';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, texto, tiempos } from '@/ui/tokens';

type Opcion = Lectura & { repetida: boolean };

type Leida = {
  // Lo que pudo haber escrito, lo más probable primero.
  opciones: Opcion[];
  elegida: number;
  ejemplo: string;
  // Lo que dice la hoja tal cual.
  escrito: string;
  // La IA no está segura o corrigió lo que escribí: no se guarda hasta que yo diga cuál es.
  duda: boolean;
  marcada: boolean;
};

const actual = (p: Leida) => p.opciones[p.elegida]!;

type Estado =
  | { fase: 'inicio'; aviso?: string }
  | { fase: 'leyendo' }
  | { fase: 'lista'; palabras: Leida[]; aviso?: string }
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
      const leidas = await pedirIA(leerFoto, undefined, {
        base64: f.base64,
        tipo: 'image/jpeg',
      });
      const db = await abrirDb();
      const lista: Leida[] = [];
      for (const p of leidas.palabras) {
        const { duda, ...lectura } = revisarLectura(p);
        // La IA a veces repite una palabra que aparece dos veces en la hoja.
        const en = lectura.opciones[0]!.en.toLowerCase();
        if (lista.some((l) => l.opciones[0]!.en.toLowerCase() === en)) continue;
        const opciones: Opcion[] = [];
        for (const o of lectura.opciones) {
          opciones.push({ ...o, repetida: (await buscarRepetida(db, o.en)) !== null });
        }
        const marcada = !duda && !opciones[0]!.repetida;
        lista.push({ opciones, elegida: 0, ejemplo: p.ejemplo, escrito: p.escrito, duda, marcada });
      }
      setEstado({ fase: 'lista', palabras: lista });
    } catch (e) {
      setEstado({ fase: 'error', error: e instanceof ErrorIA ? e : null });
    }
  };

  const tomar = async (origen: 'camara' | 'galeria') => {
    const f = await conseguirFoto(origen).catch(() => 'fallo' as const);
    if (f === 'sin-permiso' || f === 'fallo') {
      setEstado({
        fase: 'inicio',
        aviso:
          f === 'fallo'
            ? 'No se pudo abrir esa foto. Prueba con otra.'
            : 'Para tomar la foto, permite usar la cámara en los ajustes del celular.',
      });
      return;
    }
    if (!f) return;
    setFoto(f);
    void leer(f);
  };

  const cambiarPalabra = (i: number, cambio: (p: Leida) => Leida) =>
    setEstado((e) =>
      e.fase === 'lista'
        ? { ...e, palabras: e.palabras.map((p, j) => (j === i ? cambio(p) : p)) }
        : e,
    );
  const alternar = (i: number) => cambiarPalabra(i, (p) => ({ ...p, marcada: !p.marcada }));
  // Respondo "¿quisiste decir…?": con una opción queda marcada (si no la tengo ya); con Ninguna, no.
  const responder = (i: number, k: number | null) =>
    cambiarPalabra(i, (p) => ({
      ...p,
      duda: false,
      elegida: k ?? p.elegida,
      marcada: k !== null && !p.opciones[k]!.repetida,
    }));

  const guardar = async (palabras: Leida[]) => {
    const elegidas = palabras.filter((p) => p.marcada);
    if (elegidas.length === 0) return;
    setGuardando(true);
    let guardadas = 0;
    try {
      const db = await abrirDb();
      const indice = await indiceDeTemas(db);
      for (const p of elegidas) {
        const { en, es } = actual(p);
        const s = sugerirTemas(en, es, indice);
        await agregarNota(
          db,
          {
            en,
            es,
            // El ejemplo de la hoja va con la primera lectura; si elegí otra palabra, no le sirve.
            example: (p.elegida === 0 && p.ejemplo) || null,
            comment: null,
            level: 'A1',
            temas: [...s.vocabulario.slice(0, 1), ...s.gramatica],
          },
          Date.now(),
        );
        guardadas += 1;
      }
      setEstado({ fase: 'guardado', cuantas: guardadas });
    } catch {
      // Las que alcanzaron a guardarse quedan como "ya está en tu cuaderno": reintentar no las repite.
      const hechas = new Set(elegidas.slice(0, guardadas));
      setEstado({
        fase: 'lista',
        aviso: 'No se pudieron guardar todas. Intenta otra vez.',
        palabras: palabras.map((p) =>
          hechas.has(p)
            ? {
                ...p,
                marcada: false,
                opciones: p.opciones.map((o, k) =>
                  k === p.elegida ? { ...o, repetida: true } : o,
                ),
              }
            : p,
        ),
      });
    } finally {
      setGuardando(false);
    }
  };

  const elegirFoto = (
    <>
      <Boton etiqueta="Tomar foto" onPress={() => void tomar('camara')} principal grande />
      <Boton etiqueta="Elegir de la galería" onPress={() => void tomar('galeria')} grande />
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
        {sinClave ? (
          <Boton etiqueta="Ir a Ajustes" onPress={() => router.push('/ajustes')} principal grande />
        ) : foto ? (
          <Boton etiqueta="Intentar otra vez" onPress={() => void leer(foto)} principal grande />
        ) : null}
        <Boton etiqueta="Otra foto" onPress={() => setEstado({ fase: 'inicio' })} grande />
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
        <Boton etiqueta="Ver mi cuaderno" onPress={() => router.back()} principal grande />
        <Boton etiqueta="Otra foto" onPress={() => setEstado({ fase: 'inicio' })} grande />
      </>
    );
  } else {
    const { palabras } = estado;
    const marcadas = palabras.filter((p) => p.marcada).length;
    const pendientes = palabras.filter((p) => p.duda).length;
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
          {pendientes > 0 ? (
            <Text style={[texto.nota, { color: c.dificil }]}>
              {pendientes === 1
                ? 'Una palabra no la leí bien: dime cuál es para guardarla.'
                : `${pendientes} palabras no las leí bien: dime cuáles son para guardarlas.`}
            </Text>
          ) : null}
          {palabras.map((p, i) => {
            const { en, es, repetida } = actual(p);
            const corregida = escritoDistinto(p.escrito, en);
            return (
              <Animated.View
                key={`${p.opciones[0]!.en}-${i}`}
                entering={entrada(i)}
                style={[
                  styles.tarjeta,
                  {
                    backgroundColor: p.marcada ? c.acentoSuave : c.superficie,
                    borderColor: p.marcada ? c.acento : p.duda ? c.dificil : c.borde,
                  },
                ]}>
                {p.duda ? (
                  <>
                    <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>{p.escrito || en}</Text>
                    <Text style={[texto.nota, { color: c.textoSuave }]}>
                      {corregida ? 'Así lo leí en tu cuaderno.' : 'No se lee bien.'} ¿Quisiste
                      decir…?
                    </Text>
                    <View style={styles.chips}>
                      {p.opciones.map((o, k) => (
                        <Chip
                          key={o.en}
                          etiqueta={`${o.en} (${o.es})`}
                          activo={false}
                          onPress={() => responder(i, k)}
                        />
                      ))}
                      <Chip
                        etiqueta="Ninguna, no la guardes"
                        activo={false}
                        onPress={() => responder(i, null)}
                      />
                    </View>
                  </>
                ) : (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: p.marcada }}
                    onPress={() => alternar(i)}
                    style={({ pressed }) => [styles.toque, pressed && styles.presionado]}>
                    <View style={styles.fila}>
                      <Text style={[texto.cuerpoFuerte, styles.flex, { color: c.texto }]}>
                        {en}
                      </Text>
                      <Text
                        style={[texto.etiqueta, { color: p.marcada ? c.acento : c.textoSuave }]}>
                        {p.marcada ? '✓ Guardar' : 'No guardar'}
                      </Text>
                    </View>
                    <Text style={[texto.cuerpo, { color: c.texto }]}>{es}</Text>
                    {corregida ? (
                      <Text style={[texto.nota, { color: c.textoSuave }]}>
                        {`En tu cuaderno decía "${p.escrito}".`}
                      </Text>
                    ) : null}
                    {p.elegida === 0 && p.ejemplo ? (
                      <Text style={[texto.ejemplo, { color: c.textoSuave }]}>{p.ejemplo}</Text>
                    ) : null}
                    {repetida ? (
                      <Text style={[texto.nota, { color: c.dificil }]}>
                        Ya está en tu cuaderno.
                      </Text>
                    ) : null}
                  </Pressable>
                )}
              </Animated.View>
            );
          })}
          {estado.aviso ? (
            <Text accessibilityLiveRegion="polite" style={[texto.nota, { color: c.otraVez }]}>
              {estado.aviso}
            </Text>
          ) : null}
          <Boton
            etiqueta={
              guardando
                ? 'Guardando…'
                : marcadas === 1
                  ? 'Guardar 1 palabra'
                  : `Guardar ${marcadas} palabras`
            }
            onPress={() => void guardar(palabras)}
            principal
            grande
            desactivado={marcadas === 0 || guardando}
          />
          <Boton etiqueta="Otra foto" onPress={() => setEstado({ fase: 'inicio' })} grande />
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
  tarjeta: { borderRadius: radios.tarjeta, borderWidth: 1, padding: espacio[4], gap: espacio[2] },
  toque: { gap: espacio[1] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
  presionado: { transform: [{ scale: escalaPresion }] },
});
