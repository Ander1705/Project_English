import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Db } from '@/data/database';
import { abrirDb } from '@/data/db';
import { abrirNivel, notasDelNivel, pruebaQueToca } from '@/data/niveles';
import type { Nivel } from '@/data/notas';
import { aprobo, armarPrueba, type Pregunta } from '@/domain/niveles';
import { BarraProgreso } from '@/ui/BarraProgreso';
import { Boton } from '@/ui/Boton';
import { Cartulina } from '@/ui/Cartulina';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, tamanos, texto } from '@/ui/tokens';

const ANCHO_MAXIMO = 440;
// Si acierto, pasa sola a la siguiente; si fallo, espera a que vea la correcta.
const PAUSA_ACIERTO = 700;

const entrada = FadeInRight.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);
const entradaFinal = FadeInDown.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);

type Prueba = { db: Db; de: Nivel; a: Nivel; preguntas: Pregunta[] };

const necesarias = (total: number) => Math.ceil(total * 0.8);
// "hello = hola", sin importar en qué idioma salió la pregunta.
const par = (p: Pregunta) =>
  p.enIngles ? `${p.texto} = ${p.correcta}` : `${p.correcta} = ${p.texto}`;

// La prueba para pasar de nivel (decisión 30). No toca los repasos: solo abre el nivel siguiente.
export function PruebaNivel() {
  const { c } = useTema();
  const [prueba, setPrueba] = useState<Prueba | 'ninguna' | 'fallo' | null>(null);
  const [empezada, setEmpezada] = useState(false);
  const [pos, setPos] = useState(0);
  const [elegida, setElegida] = useState<string | null>(null);
  const [falladas, setFalladas] = useState<Pregunta[]>([]);
  // Al pasar: si el nivel nuevo quedó abierto.
  const [abierto, setAbierto] = useState<'abriendo' | 'si' | 'fallo'>('abriendo');

  useEffect(() => {
    let vigente = true;
    abrirDb()
      .then(async (db) => {
        const toca = await pruebaQueToca(db);
        if (!toca) return 'ninguna' as const;
        return { db, ...toca, preguntas: armarPrueba(await notasDelNivel(db, toca.de)) };
      })
      .then((p) => vigente && setPrueba(p))
      .catch(() => vigente && setPrueba('fallo'));
    return () => {
      vigente = false;
    };
  }, []);

  const lista = typeof prueba === 'object' && prueba ? prueba : null;
  const total = lista?.preguntas.length ?? 0;
  const actual = lista?.preguntas[pos];
  const terminada = lista !== null && empezada && pos >= total;
  const aciertos = Math.min(pos, total) - falladas.length;
  const paso = terminada && aprobo(aciertos, total);

  const abrir = () => {
    if (!lista) return;
    setAbierto('abriendo');
    abrirNivel(lista.db, lista.a).then(
      () => setAbierto('si'),
      () => setAbierto('fallo'),
    );
  };

  // A la siguiente pregunta; después de la última, el resultado (y si pasé, se abre el nivel).
  const avanzar = () => {
    setElegida(null);
    setPos(pos + 1);
    if (pos + 1 < total) return;
    const ok = aprobo(total - falladas.length, total);
    void Haptics.notificationAsync(
      ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
    if (ok) abrir();
  };

  const elegir = (opcion: string) => {
    if (!actual || elegida !== null) return;
    setElegida(opcion);
    const bien = opcion === actual.correcta;
    void Haptics.notificationAsync(
      bien ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    );
    if (bien) setTimeout(avanzar, PAUSA_ACIERTO);
    else setFalladas((f) => [...f, actual]);
  };

  let contenido: ReactNode;
  if (prueba === null) {
    contenido = <ActivityIndicator color={c.acento} />;
  } else if (prueba === 'ninguna' || prueba === 'fallo') {
    contenido = (
      <View style={styles.bloque}>
        <Text style={[texto.cuerpo, styles.centrado, { color: c.texto }]}>
          {prueba === 'ninguna'
            ? 'Ya abriste todos los niveles que Eco tiene por ahora.'
            : 'No se pudo preparar la prueba. Intenta otra vez.'}
        </Text>
        <Boton etiqueta="Volver" onPress={() => router.back()} principal grande />
      </View>
    );
  } else if (!empezada) {
    contenido = (
      <View style={styles.bloque}>
        <Cartulina
          style={styles.tarjeta}
          cabecera={
            <Text
              style={[texto.etiqueta, { color: c.textoSuave }]}>{`Prueba de ${prueba.de}`}</Text>
          }>
          <Text style={[texto.fraseFicha, { color: c.texto }]}>{`¿Ya pasaste ${prueba.de}?`}</Text>
          <Text style={[texto.cuerpoFicha, { color: c.texto }]}>
            {`${total} preguntas: ves una palabra o frase y eliges su traducción. Con ${necesarias(total)} bien abres ${prueba.a}.`}
          </Text>
          <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
            No cambia tus repasos. Si no pasas, la repites cuando quieras.
          </Text>
        </Cartulina>
        <Boton etiqueta="Empezar" onPress={() => setEmpezada(true)} principal grande />
      </View>
    );
  } else if (terminada) {
    contenido = (
      <Animated.View entering={entradaFinal} style={styles.bloque}>
        <Cartulina
          style={styles.tarjeta}
          cabecera={
            <Text
              style={[texto.etiqueta, { color: c.textoSuave }]}>{`Prueba de ${prueba.de}`}</Text>
          }>
          <Text style={[texto.fraseFicha, { color: c.texto }]}>
            {paso ? `¡Pasaste ${prueba.de}!` : 'Todavía no'}
          </Text>
          <Text style={[texto.cuerpoFicha, { color: c.texto }]}>
            {paso
              ? `Sacaste ${aciertos} de ${total}.`
              : `Sacaste ${aciertos} de ${total}; necesitas ${necesarias(total)}. Sigue con tu sesión de cada día y vuelve a intentarlo cuando quieras.`}
          </Text>
          {paso && abierto === 'si' ? (
            <Text style={[texto.cuerpoFicha, { color: c.facil }]}>
              {`Abriste ${prueba.a}: sus palabras entran poco a poco en tu sesión diaria, después de las de ${prueba.de} que te falten.`}
            </Text>
          ) : null}
          {paso && abierto === 'fallo' ? (
            <Text style={[texto.cuerpoFicha, { color: c.otraVez }]}>
              {`No se pudo abrir ${prueba.a}. Toca "Abrir ${prueba.a}" para intentarlo otra vez.`}
            </Text>
          ) : null}
          {falladas.length > 0 ? (
            <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
              {`Para repasar: ${falladas.map(par).join(', ')}.`}
            </Text>
          ) : null}
        </Cartulina>
        {paso && abierto === 'fallo' ? (
          <Boton etiqueta={`Abrir ${prueba.a}`} onPress={abrir} principal grande />
        ) : (
          <Boton etiqueta="Volver" onPress={() => router.back()} principal grande />
        )}
      </Animated.View>
    );
  } else if (actual) {
    const resuelta = elegida !== null;
    contenido = (
      // La llave cambia con cada pregunta: así cada una entra nueva.
      <Animated.View key={pos} entering={entrada} style={styles.bloque}>
        <Cartulina
          style={styles.tarjeta}
          cabecera={
            <Text style={[texto.etiqueta, { color: c.textoSuave }]}>
              {actual.enIngles ? 'Inglés → español' : 'Español → inglés'}
            </Text>
          }>
          <Text
            style={[
              actual.texto.length > 12 ? texto.fraseFicha : texto.palabraGrande,
              { color: c.texto },
            ]}>
            {actual.texto}
          </Text>
        </Cartulina>
        <View style={styles.opciones}>
          {actual.opciones.map((opcion) => {
            const correcta = resuelta && opcion === actual.correcta;
            const mal = resuelta && opcion === elegida && !correcta;
            return (
              <Pressable
                key={opcion}
                accessibilityRole="button"
                accessibilityState={{ disabled: resuelta, selected: opcion === elegida }}
                disabled={resuelta}
                onPress={() => elegir(opcion)}
                style={({ pressed }) => [
                  styles.opcion,
                  {
                    backgroundColor: c.superficie,
                    borderColor: correcta ? c.facil : mal ? c.otraVez : c.borde,
                    borderWidth: correcta || mal ? 2 : 1,
                  },
                  pressed && styles.presionado,
                ]}>
                <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>{opcion}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text
          accessibilityLiveRegion="polite"
          style={[
            texto.cuerpoFuerte,
            styles.centrado,
            { color: elegida === actual.correcta ? c.facil : c.otraVez },
          ]}>
          {!resuelta ? ' ' : elegida === actual.correcta ? '¡Bien!' : `Era: ${actual.correcta}`}
        </Text>
        {resuelta && elegida !== actual.correcta ? (
          <Boton etiqueta="Siguiente" onPress={avanzar} principal grande />
        ) : null}
      </Animated.View>
    );
  }

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado
        titulo="Prueba de nivel"
        derecha={
          empezada && !terminada ? (
            <Text style={[texto.etiqueta, { color: c.textoSuave }]}>
              {`${Math.min(pos + 1, total)} de ${total}`}
            </Text>
          ) : null
        }
      />
      {empezada && total > 0 ? <BarraProgreso hechas={Math.min(pos, total)} total={total} /> : null}
      <ScrollView contentContainerStyle={styles.zona}>{contenido}</ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5], gap: espacio[3] },
  zona: { flexGrow: 1, justifyContent: 'center', paddingVertical: espacio[4] },
  bloque: { alignItems: 'center', gap: espacio[4] },
  tarjeta: { alignSelf: 'stretch', maxWidth: ANCHO_MAXIMO },
  opciones: { alignSelf: 'stretch', maxWidth: ANCHO_MAXIMO, gap: espacio[2] },
  opcion: {
    minHeight: tamanos.toque,
    justifyContent: 'center',
    paddingHorizontal: espacio[4],
    paddingVertical: espacio[3],
    borderRadius: radios.boton,
  },
  presionado: { transform: [{ scale: escalaPresion }] },
  centrado: { textAlign: 'center' },
});
