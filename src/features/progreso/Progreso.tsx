import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { abrirDb } from '@/data/db';
import { pruebaQueToca } from '@/data/niveles';
import type { Nivel } from '@/data/notas';
import {
  dominioPorNivel,
  masDificiles,
  palabrasPorEtapa,
  repasosPorDia,
  type Dificil,
  type DominioNivel,
} from '@/data/progreso';
import { NOMBRES_ETAPA } from '@/domain/ladder';
import { UMBRAL_PRUEBA } from '@/domain/niveles';
import {
  calendario,
  nivelDeCalor,
  porcentaje,
  racha,
  type DiaCalendario,
  type Racha,
} from '@/domain/progreso';
import { diaBogota, fechaLarga } from '@/domain/tiempo';
import { Boton } from '@/ui/Boton';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

const SEMANAS = 16;
// El mismo azul, de claro a oscuro: más repasos, más tinta (en oscuro, más brillo).
const TINTA = [0, 0.3, 0.55, 0.8, 1];
const LETRAS_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const veces = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

const entrada = (orden: number) =>
  FadeInDown.delay(tiempos.escalonado * orden)
    .springify(resortes.entrada.duration)
    .dampingRatio(resortes.entrada.dampingRatio);

type Datos = {
  racha: Racha;
  semanas: DiaCalendario[][];
  etapas: number[];
  niveles: DominioNivel[];
  dificiles: Dificil[];
  // La prueba para pasar al nivel siguiente, si hay uno con mazo.
  prueba: { de: Nivel; a: Nivel } | null;
};

// Mi progreso: la racha, los días que estudié, cuánto domino de cada nivel y lo que más me cuesta.
export function Progreso() {
  const { c } = useTema();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [fallo, setFallo] = useState(false);
  const [tocado, setTocado] = useState<DiaCalendario | null>(null);

  // Al volver de una palabra (o de estudiar) los números pueden haber cambiado.
  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      (async () => {
        const db = await abrirDb();
        const [repasos, etapas, niveles, dificiles, prueba] = await Promise.all([
          repasosPorDia(db),
          palabrasPorEtapa(db),
          dominioPorNivel(db),
          masDificiles(db),
          pruebaQueToca(db),
        ]);
        const hoy = diaBogota(Date.now());
        if (!vigente) return;
        setDatos({
          racha: racha(repasos.keys(), hoy),
          semanas: calendario(repasos, hoy, SEMANAS),
          etapas,
          niveles,
          dificiles,
          prueba,
        });
      })().catch(() => vigente && setFallo(true));
      return () => {
        vigente = false;
      };
    }, []),
  );

  const tarjeta = (orden: number, titulo: string, hijos: ReactNode) => (
    <Animated.View
      entering={entrada(orden)}
      style={[styles.tarjeta, { backgroundColor: c.superficie, borderColor: c.borde }]}>
      <Text accessibilityRole="header" style={[texto.cuerpoFuerte, { color: c.texto }]}>
        {titulo}
      </Text>
      {hijos}
    </Animated.View>
  );

  let contenido: ReactNode;
  if (fallo) {
    contenido = (
      <Text style={[texto.cuerpo, { color: c.texto }]}>
        No se pudo leer tu progreso. Cierra la app y vuelve a abrirla.
      </Text>
    );
  } else if (!datos) {
    contenido = <ActivityIndicator color={c.acento} style={styles.cargando} />;
  } else {
    const { racha: r, semanas, etapas, niveles, dificiles, prueba } = datos;
    const dominioDe = prueba ? niveles.find((n) => n.nivel === prueba.de) : undefined;
    const pasados = semanas.flat().filter((d) => !d.futuro);
    const estudiados = pasados.filter((d) => d.repasos > 0).length;
    const maxEtapa = Math.max(1, ...etapas);
    const animo = r.hoyEstudiado
      ? 'Hoy ya estudiaste. ¡Sigue así!'
      : r.actual > 0
        ? 'Estudia hoy para no perder tu racha.'
        : 'Estudia hoy para empezar una racha.';

    contenido = (
      <>
        <Animated.View
          entering={entrada(0)}
          accessible
          accessibilityLabel={`Racha: ${veces(r.actual, 'día seguido', 'días seguidos')}. ${animo}`}
          style={[styles.tarjeta, { backgroundColor: c.superficie, borderColor: c.borde }]}>
          <View style={styles.fila}>
            <SymbolView
              name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'whatshot' }}
              tintColor={r.actual > 0 ? c.acento : c.textoSuave}
              size={40}
            />
            <Text style={[texto.numero, { color: c.texto }]}>{r.actual}</Text>
            <Text style={[texto.cuerpoFuerte, styles.flex, { color: c.texto }]}>
              {r.actual === 1 ? 'día seguido' : 'días seguidos'}
            </Text>
          </View>
          <Text style={[texto.cuerpo, { color: c.texto }]}>{animo}</Text>
          {r.mejor > 0 ? (
            <Text style={[texto.nota, { color: c.textoSuave }]}>
              {`Tu mejor racha: ${veces(r.mejor, 'día', 'días')}.`}
            </Text>
          ) : null}
        </Animated.View>

        {tarjeta(
          1,
          'Días que estudiaste',
          <>
            <Text style={[texto.nota, { color: c.textoSuave }]}>
              {`${veces(estudiados, 'día', 'días')} de los últimos ${pasados.length}.`}
            </Text>
            <View
              style={styles.calendario}
              accessible
              accessibilityLabel={`Calendario de las últimas ${SEMANAS} semanas: estudiaste ${veces(estudiados, 'día', 'días')}.`}>
              <View style={styles.columna}>
                {LETRAS_DIA.map((l, i) => (
                  <View key={i} style={styles.celda}>
                    <Text style={[texto.mini, styles.letra, { color: c.textoSuave }]}>
                      {i % 2 === 0 ? l : ''}
                    </Text>
                  </View>
                ))}
              </View>
              {semanas.map((semana) => (
                <View key={semana[0]!.dia} style={styles.columna}>
                  {semana.map((d) => {
                    const nivel = nivelDeCalor(d.repasos);
                    const elegido = tocado?.dia === d.dia;
                    return (
                      <Pressable
                        key={d.dia}
                        disabled={d.futuro}
                        onPress={() => setTocado(elegido ? null : d)}
                        hitSlop={2}
                        style={[
                          styles.celda,
                          styles.cuadro,
                          !d.futuro && { backgroundColor: c.pista },
                          elegido && { borderColor: c.texto, borderWidth: 2 },
                        ]}>
                        {nivel > 0 ? (
                          <View
                            style={[
                              StyleSheet.absoluteFill,
                              styles.tinta,
                              { backgroundColor: c.acento, opacity: TINTA[nivel] },
                            ]}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
            <View style={styles.leyenda}>
              <Text style={[texto.mini, { color: c.textoSuave }]}>Menos</Text>
              {TINTA.map((t, i) => (
                <View key={i} style={[styles.muestra, { backgroundColor: c.pista }]}>
                  {i > 0 ? (
                    <View
                      style={[
                        StyleSheet.absoluteFill,
                        styles.tinta,
                        { backgroundColor: c.acento, opacity: t },
                      ]}
                    />
                  ) : null}
                </View>
              ))}
              <Text style={[texto.mini, { color: c.textoSuave }]}>Más</Text>
            </View>
            <Text accessibilityLiveRegion="polite" style={[texto.nota, { color: c.texto }]}>
              {tocado
                ? `${fechaLarga(tocado.dia)}: ${
                    tocado.repasos > 0
                      ? veces(tocado.repasos, 'ficha repasada', 'fichas repasadas')
                      : 'no estudiaste'
                  }.`
                : 'Toca un día para ver cuántas fichas repasaste.'}
            </Text>
          </>,
        )}

        {tarjeta(
          2,
          'Cuánto dominas',
          <>
            {niveles.map((n) => {
              const pct = porcentaje(n.dominadas, n.total);
              return (
                <View
                  key={n.nivel}
                  style={styles.medidor}
                  accessible
                  accessibilityLabel={`${n.nivel}: dominas ${n.dominadas} de ${n.total} palabras, ${pct} %.`}>
                  <View style={styles.fila}>
                    <Text style={[texto.etiqueta, styles.flex, { color: c.texto }]}>
                      {`${n.nivel}: ${n.dominadas} de ${n.total} palabras`}
                    </Text>
                    <Text style={[texto.etiqueta, { color: c.texto }]}>{`${pct} %`}</Text>
                  </View>
                  <View style={[styles.pista, { backgroundColor: c.acentoSuave }]}>
                    {n.dominadas > 0 ? (
                      <View
                        style={[
                          styles.relleno,
                          { width: `${Math.max(pct, 2)}%`, backgroundColor: c.acento },
                        ]}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
            <Text style={[texto.nota, { color: c.textoSuave }]}>
              Una palabra está dominada cuando llega a la etapa 4 y la recuerdas aunque pasen 3
              semanas sin verla.
            </Text>
            {prueba ? (
              <>
                <Text style={[texto.cuerpo, { color: c.texto }]}>
                  {porcentaje(dominioDe?.dominadas ?? 0, dominioDe?.total ?? 0) >= UMBRAL_PRUEBA
                    ? `Ya dominas buena parte de ${prueba.de}. Haz la prueba y abre ${prueba.a}.`
                    : `¿Ya sabes ${prueba.de} de tus clases? Haz la prueba y abre ${prueba.a} de una vez.`}
                </Text>
                <Boton
                  etiqueta={`Hacer la prueba de ${prueba.de}`}
                  onPress={() => router.push('/prueba')}
                />
              </>
            ) : null}
          </>,
        )}

        {tarjeta(
          3,
          'Tus palabras por etapa',
          etapas.map((n, i) => (
            <View
              key={i}
              style={styles.medidor}
              accessible
              accessibilityLabel={`${i === 0 ? 'Sin estudiar' : `Etapa ${i}, ${NOMBRES_ETAPA[i - 1]}`}: ${veces(n, 'palabra', 'palabras')}.`}>
              <View style={styles.fila}>
                <Text style={[texto.nota, styles.flex, { color: c.texto }]}>
                  {i === 0 ? 'Sin estudiar' : `${i}. ${NOMBRES_ETAPA[i - 1]}`}
                </Text>
                <Text style={[texto.etiqueta, { color: c.texto }]}>{n}</Text>
              </View>
              <View style={styles.barra}>
                {n > 0 ? (
                  <View
                    style={[
                      styles.relleno,
                      {
                        width: `${Math.max((n / maxEtapa) * 100, 2)}%`,
                        // Sin estudiar en gris; las etapas en azul, más oscuro cuanto más arriba.
                        backgroundColor: i === 0 ? c.borde : c.acento,
                        opacity: i === 0 ? 1 : 0.4 + 0.12 * i,
                      },
                    ]}
                  />
                ) : null}
              </View>
            </View>
          )),
        )}

        {tarjeta(
          4,
          'Las que más te cuestan',
          dificiles.length === 0 ? (
            <Text style={[texto.nota, { color: c.textoSuave }]}>
              Aquí aparecen las palabras que más veces respondes «Otra vez».
            </Text>
          ) : (
            dificiles.map((d) => (
              <Pressable
                key={d.id}
                accessibilityRole="button"
                accessibilityLabel={`${d.en}, ${d.es}. Fallada ${veces(d.fallos, 'vez', 'veces')}.`}
                onPress={() => router.push({ pathname: '/nota', params: { id: d.id } })}
                style={({ pressed }) => [styles.dificil, pressed && styles.presionado]}>
                <View style={styles.flex}>
                  <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>{d.en}</Text>
                  <Text style={[texto.nota, { color: c.textoSuave }]}>{d.es}</Text>
                </View>
                <Text style={[texto.etiqueta, { color: c.textoSuave }]}>
                  {veces(d.fallos, 'vez', 'veces')}
                </Text>
              </Pressable>
            ))
          ),
        )}
      </>
    );
  }

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado titulo="Tu progreso" />
      <ScrollView contentContainerStyle={styles.contenido}>{contenido}</ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5] },
  contenido: { gap: espacio[4], paddingTop: espacio[4], paddingBottom: espacio[10] },
  cargando: { paddingTop: espacio[10] },
  tarjeta: { borderRadius: radios.tarjeta, borderWidth: 1, padding: espacio[4], gap: espacio[3] },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  flex: { flex: 1, minWidth: 0 },
  calendario: { flexDirection: 'row', gap: 3 },
  columna: { flex: 1, gap: 3 },
  celda: { aspectRatio: 1, justifyContent: 'center' },
  cuadro: { borderRadius: 3, overflow: 'hidden' },
  tinta: { borderRadius: 3 },
  letra: { textAlign: 'center' },
  leyenda: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  muestra: { width: 12, height: 12, borderRadius: 3, overflow: 'hidden' },
  medidor: { gap: espacio[1] },
  pista: { height: 8, borderRadius: radios.pildora, overflow: 'hidden' },
  barra: { height: 10 },
  relleno: { height: '100%', borderRadius: 4 },
  dificil: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    minHeight: tamanos.toque,
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
