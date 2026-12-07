import { router, useFocusEffect, type Href } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { preferencias } from '@/data/ajustes';
import { abrirDb } from '@/data/db';
import { contarNotas, sesionDeHoy } from '@/data/fichas';
import { pruebaQueToca } from '@/data/niveles';
import type { Nivel } from '@/data/notas';
import { dominioPorNivel, repasosPorDia } from '@/data/progreso';
import { UMBRAL_PRUEBA } from '@/domain/niveles';
import { porcentaje, racha, type Racha } from '@/domain/progreso';
import { diaBogota } from '@/domain/tiempo';
import { programarRecordatorio } from '@/services/recordatorio';
import { Cartulina } from '@/ui/Cartulina';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

// Entradas escalonadas: primero la sesión, luego los accesos.
const entrada = (orden: number) =>
  FadeInDown.delay(tiempos.escalonado * orden)
    .springify(resortes.entrada.duration)
    .dampingRatio(resortes.entrada.dampingRatio);

// Unos 12 segundos por ficha: voltear es más rápido, escribir más lento.
const minutos = (fichas: number) => Math.max(1, Math.round((fichas * 12) / 60));

type Acceso = {
  titulo: string;
  detalle: string;
  ruta: Href;
  icono: SymbolViewProps['name'];
};

const ACCESOS: Acceso[] = [
  {
    titulo: 'Solo fichas',
    detalle: 'Voltea y escucha a tu ritmo',
    ruta: '/fichas',
    icono: { ios: 'rectangle.on.rectangle', android: 'style', web: 'style' },
  },
  {
    titulo: 'Revuelto',
    detalle: 'Al azar, sin mover tus repasos',
    ruta: { pathname: '/fichas', params: { modo: 'revuelto' } },
    icono: { ios: 'shuffle', android: 'shuffle', web: 'shuffle' },
  },
  {
    titulo: 'Mi cuaderno',
    detalle: 'Tus palabras por tema',
    ruta: '/cuaderno',
    icono: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  },
  {
    titulo: 'Mis errores',
    detalle: 'Lo que fallaste estas dos semanas',
    ruta: { pathname: '/fichas', params: { filtro: 'errores' } },
    icono: { ios: 'arrow.counterclockwise', android: 'history', web: 'history' },
  },
];

export default function Inicio() {
  const { c } = useTema();
  const [total, setTotal] = useState<number | null>(null);
  const [deHoy, setDeHoy] = useState<number | null>(null);
  const [dias, setDias] = useState<Racha | null>(null);
  const [propuesta, setPropuesta] = useState<{ de: Nivel; a: Nivel } | null>(null);

  // Abrir la base aquí también prepara el mazo la primera vez, antes de entrar a estudiar.
  // Se vuelve a contar al regresar: después de estudiar o de agregar palabras cambia.
  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      abrirDb()
        .then((db) =>
          Promise.all([
            contarNotas(db),
            sesionDeHoy(db, Date.now()),
            repasosPorDia(db),
            preferencias(db),
            pruebaQueToca(db),
            dominioPorNivel(db),
          ]),
        )
        .then(([n, sesion, repasos, p, prueba, niveles]) => {
          const r = racha(repasos.keys(), diaBogota(Date.now()));
          // Al volver de estudiar, el aviso de hoy ya sobra: se programa desde mañana.
          programarRecordatorio(p.recordatorio, r.hoyEstudiado).catch(() => {});
          if (!vigente) return;
          setTotal(n);
          setDeHoy(sesion.fichas.length);
          setDias(r);
          // Con el 70 % del nivel dominado, Inicio propone la prueba para pasar al siguiente.
          const nivel = niveles.find((x) => x.nivel === prueba?.de);
          setPropuesta(
            prueba && nivel && porcentaje(nivel.dominadas, nivel.total) >= UMBRAL_PRUEBA
              ? prueba
              : null,
          );
        })
        .catch(() => {});
      return () => {
        vigente = false;
      };
    }, []),
  );

  const resumenHoy =
    deHoy === null
      ? ' '
      : deHoy === 0
        ? 'Nada pendiente por hoy. ¡Bien hecho!'
        : `${deHoy} ${deHoy === 1 ? 'ficha' : 'fichas'}, unos ${minutos(deHoy)} ${minutos(deHoy) === 1 ? 'minuto' : 'minutos'}`;

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <ScrollView contentContainerStyle={styles.contenido}>
        <View style={styles.fila}>
          <View style={styles.titulo}>
            <Text style={[texto.titulo, { color: c.texto }]}>Eco</Text>
            <Text style={[texto.nota, { color: c.textoSuave }]}>
              {total === null ? ' ' : `${total} palabras en tu mazo`}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              dias?.actual
                ? `Racha de ${dias.actual} ${dias.actual === 1 ? 'día' : 'días'}. Ver tu progreso`
                : 'Ver tu progreso'
            }
            onPress={() => router.push('/progreso')}
            style={({ pressed }) => [
              styles.racha,
              { backgroundColor: c.superficie, borderColor: c.borde },
              pressed && styles.presionado,
            ]}>
            <SymbolView
              name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'whatshot' }}
              // Gris si hoy todavía no estudio: la racha está en juego.
              tintColor={dias?.hoyEstudiado ? c.acento : c.textoSuave}
              size={22}
            />
            <Text style={[texto.etiqueta, { color: c.texto }]}>
              {dias?.actual ? `${dias.actual} ${dias.actual === 1 ? 'día' : 'días'}` : 'Progreso'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ajustes"
            onPress={() => router.push('/ajustes')}
            style={({ pressed }) => [styles.botonIcono, pressed && styles.presionado]}>
            <SymbolView
              name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
              tintColor={c.textoSuave}
              size={26}
            />
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Buscar una palabra o frase"
          onPress={() => router.push('/buscar')}
          style={({ pressed }) => [
            styles.buscar,
            { backgroundColor: c.superficie, borderColor: c.borde },
            pressed && styles.presionado,
          ]}>
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            tintColor={c.textoSuave}
            size={22}
          />
          <Text style={[texto.cuerpo, { color: c.textoSuave }]}>Buscar una palabra o frase</Text>
        </Pressable>

        <Animated.View entering={entrada(0)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Empezar sesión de hoy. ${resumenHoy}`}
            onPress={() => router.push('/sesion')}
            style={({ pressed }) => pressed && styles.presionado}>
            <Cartulina
              cabecera={<Text style={[texto.etiqueta, { color: c.textoSuave }]}>Hoy</Text>}>
              <Text style={[texto.fraseFicha, { color: c.texto }]}>Empezar sesión de hoy</Text>
              <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>{resumenHoy}</Text>
            </Cartulina>
          </Pressable>
        </Animated.View>

        {propuesta ? (
          <Animated.View entering={entrada(1)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`¿Pasamos a ${propuesta.a}? Ya dominas buena parte de ${propuesta.de}. Hacer la prueba`}
              onPress={() => router.push('/prueba')}
              style={({ pressed }) => [
                styles.propuesta,
                { backgroundColor: c.acentoSuave, borderColor: c.acento },
                pressed && styles.presionado,
              ]}>
              <SymbolView
                name={{ ios: 'trophy', android: 'emoji_events', web: 'emoji_events' }}
                tintColor={c.acento}
                size={26}
              />
              <View style={styles.titulo}>
                <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>
                  {`¿Pasamos a ${propuesta.a}?`}
                </Text>
                <Text style={[texto.nota, { color: c.textoSuave }]}>
                  {`Ya dominas buena parte de ${propuesta.de}. Haz la prueba.`}
                </Text>
              </View>
            </Pressable>
          </Animated.View>
        ) : null}

        <View style={styles.accesos}>
          {ACCESOS.map((a, i) => (
            <Animated.View key={a.titulo} entering={entrada(i + 1)} style={styles.acceso}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${a.titulo}. ${a.detalle}`}
                onPress={() => router.push(a.ruta)}
                style={({ pressed }) => [
                  styles.tarjeta,
                  { backgroundColor: c.superficie, borderColor: c.borde },
                  pressed && styles.presionado,
                ]}>
                <SymbolView name={a.icono} tintColor={c.acento} size={26} />
                <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>{a.titulo}</Text>
                <Text style={[texto.nota, { color: c.textoSuave }]}>{a.detalle}</Text>
              </Pressable>
            </Animated.View>
          ))}
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Agregar palabra"
        onPress={() => router.push('/nota')}
        style={({ pressed }) => [
          styles.agregar,
          { backgroundColor: c.acento },
          pressed && styles.presionado,
        ]}>
        <SymbolView
          name={{ ios: 'plus', android: 'add', web: 'add' }}
          tintColor={c.sobreAcento}
          size={22}
        />
        <Text style={[texto.boton, { color: c.sobreAcento }]}>Agregar palabra</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5] },
  contenido: { gap: espacio[4], paddingTop: espacio[6], paddingBottom: espacio[4] },
  fila: { flexDirection: 'row', alignItems: 'center' },
  titulo: { flex: 1 },
  buscar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
  },
  racha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[1],
    minHeight: tamanos.toque,
    paddingHorizontal: espacio[3],
    borderRadius: radios.pildora,
    borderWidth: 1,
  },
  accesos: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[3] },
  // Dos por fila; si la letra es muy grande, cada uno baja a su propia fila.
  acceso: { flexGrow: 1, flexBasis: '45%', minWidth: 150 },
  tarjeta: {
    flexGrow: 1,
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    padding: espacio[4],
    gap: espacio[1],
  },
  propuesta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    borderRadius: radios.tarjeta,
    borderWidth: 1,
    padding: espacio[4],
  },
  // Abajo a la derecha, fuera del scroll para que siempre se vea.
  agregar: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[2],
    minHeight: tamanos.botonGrande,
    paddingHorizontal: espacio[5],
    marginVertical: espacio[3],
    borderRadius: radios.pildora,
  },
  botonIcono: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
