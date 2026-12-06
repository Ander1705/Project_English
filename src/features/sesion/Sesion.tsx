import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInRight,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pedirIA } from '@/ai';
import { frases } from '@/ai/prompts/frases';
import type { Db } from '@/data/database';
import { abrirDb } from '@/data/db';
import { guardarRepaso, palabrasConocidas, sesionDeHoy, type FichaSesion } from '@/data/fichas';
import { ejercicioDe, huecoEnFrase, NOMBRES_ETAPA, type Hueco } from '@/domain/ladder';
import { reencolar } from '@/domain/session';
import type { Calificacion } from '@/domain/srs';
import { callar } from '@/services/voz';
import { Cartulina } from '@/ui/Cartulina';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, resortes, tamanos, texto, tiempos } from '@/ui/tokens';

import { EjercicioEscribir } from './EjercicioEscribir';
import { EjercicioVoltear } from './EjercicioVoltear';

type Resumen = {
  respondidas: number;
  bien: number;
  // Palabras que subieron de etapa hoy, con la etapa nueva.
  subieron: { en: string; etapa: number }[];
  // Palabras que respondí "Otra vez" (sin repetir).
  falladas: string[];
};

const ANCHO_MAXIMO = 440;
// Lo que ocupan, debajo de la ficha, la fila de Escuchar y los botones de calificar.
const ALTO_DEBAJO = 150;

const entrada = FadeInRight.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);
const entradaResumen = FadeInDown.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);

// Barra de progreso: solo crece, con una transición corta.
function Progreso({ hechas, total }: { hechas: number; total: number }) {
  const { c } = useTema();
  const fraccion = useSharedValue(0);
  useEffect(() => {
    fraccion.set(withTiming(total === 0 ? 0 : hechas / total, { duration: tiempos.normal }));
  }, [fraccion, hechas, total]);
  const relleno = useAnimatedStyle(() => ({ width: `${fraccion.get() * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: hechas }}
      style={[styles.pista, { backgroundColor: c.pista }]}>
      <Animated.View style={[styles.relleno, { backgroundColor: c.acento }, relleno]} />
    </View>
  );
}

export function Sesion() {
  const { c } = useTema();
  const [db, setDb] = useState<Db | null>(null);
  const [cola, setCola] = useState<FichaSesion[] | null>(null);
  const [atrasadas, setAtrasadas] = useState(0);
  const [pos, setPos] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [falloGuardar, setFalloGuardar] = useState(false);
  const [zona, setZona] = useState<{ ancho: number; alto: number } | null>(null);
  const [resumen, setResumen] = useState<Resumen>({
    respondidas: 0,
    bien: 0,
    subieron: [],
    falladas: [],
  });
  // Cuándo apareció el ejercicio actual, para guardar cuánto tardé en responder.
  const desde = useRef(0);
  // Frases nuevas de la IA para "Completa la frase" (etapa 4), por ficha.
  const [huecosIA, setHuecosIA] = useState<Record<string, Hueco>>({});

  useEffect(() => {
    let vigente = true;
    (async () => {
      const abierta = await abrirDb();
      const sesion = await sesionDeHoy(abierta, Date.now());
      if (!vigente) return;
      setDb(abierta);
      setCola(sesion.fichas);
      setAtrasadas(sesion.atrasadas);
      void prepararFrases(abierta, sesion.fichas);
    })().catch(() => vigente && setFallo(true));

    // En segundo plano, una a una (el plan gratuito limita cuántas por minuto): cuando llegue a esa
    // ficha, la frase ya está lista. Sin IA (sin clave, sin internet…) se usa el ejemplo de la
    // palabra, como siempre, y no se insiste.
    async function prepararFrases(abierta: Db, fichas: FichaSesion[]) {
      const etapa4 = fichas.filter((f) => f.direction === 'producir' && f.stage === 4);
      if (etapa4.length === 0) return;
      try {
        const conocidas = await palabrasConocidas(abierta);
        for (const f of etapa4) {
          const r = await pedirIA(frases, { en: f.en, es: f.es, conocidas });
          if (!vigente) return;
          const huecos = r.frases.flatMap((x) => {
            const h = huecoEnFrase(f.en, x.en);
            return h ? [{ ...h, traduccion: x.es }] : [];
          });
          const elegido = huecos[Math.floor(Math.random() * huecos.length)];
          if (elegido) setHuecosIA((antes) => ({ ...antes, [f.id]: elegido }));
        }
      } catch {
        // Sin frases de la IA: quedan las de siempre.
      }
    }
    return () => {
      vigente = false;
    };
  }, []);

  useEffect(() => callar, []);
  useEffect(() => {
    desde.current = Date.now();
  }, [pos]);

  const actual = cola?.[pos];
  const terminada = cola !== null && cola.length > 0 && pos >= cola.length;

  // Una vibración de logro al terminar, una sola vez.
  useEffect(() => {
    if (terminada) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [terminada]);

  const calificar = async (calificacion: Calificacion) => {
    if (!db || !actual || ocupado) return;
    setOcupado(true);
    const ahora = Date.now();
    try {
      const r = await guardarRepaso(
        db,
        actual.id,
        calificacion,
        'sesion',
        ahora,
        ahora - desde.current,
      );
      setFalloGuardar(false);
      if (r) {
        setResumen((s) => ({
          respondidas: s.respondidas + 1,
          bien: s.bien + (calificacion === 'bien' || calificacion === 'facil' ? 1 : 0),
          subieron:
            r.despues > r.antes ? [...s.subieron, { en: actual.en, etapa: r.despues }] : s.subieron,
          falladas:
            calificacion === 'otraVez' && !s.falladas.includes(actual.en)
              ? [...s.falladas, actual.en]
              : s.falladas,
        }));
        // Si vuelve en minutos, se repite al final, ya con su etapa y su estado nuevos.
        const respondida = { ...actual, stage: r.despues, state: r.state, due: r.due };
        setCola((c) => c && reencolar(c, respondida, ahora));
      }
    } catch {
      setFalloGuardar(true);
    }
    setPos((p) => p + 1);
    setOcupado(false);
  };

  const boton = (etiqueta: string, alTocar: () => void, principal: boolean) => (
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

  let contenido: ReactNode;
  if (fallo) {
    contenido = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, { color: c.texto }]}>No pudimos preparar tu sesión.</Text>
        {boton('Volver', () => router.back(), true)}
      </View>
    );
  } else if (!cola || !zona) {
    contenido = <ActivityIndicator color={c.acento} />;
  } else if (cola.length === 0) {
    contenido = (
      <View style={styles.aviso}>
        <Text style={[texto.fraseFicha, styles.centrado, { color: c.texto }]}>
          Hoy no tienes nada pendiente.
        </Text>
        <Text style={[texto.cuerpo, styles.centrado, { color: c.textoSuave }]}>
          Ya repasaste lo de hoy y viste tus palabras nuevas. Si quieres seguir, repasa con Solo
          fichas.
        </Text>
        {boton('Ir a Solo fichas', () => router.replace('/fichas'), true)}
      </View>
    );
  } else if (terminada) {
    contenido = (
      <Animated.View entering={entradaResumen} style={styles.resumen}>
        <Cartulina
          style={{ width: Math.min(zona.ancho, ANCHO_MAXIMO) }}
          cabecera={<Text style={[texto.etiqueta, { color: c.textoSuave }]}>Sesión de hoy</Text>}>
          <Text style={[texto.fraseFicha, { color: c.texto }]}>¡Listo por hoy!</Text>
          <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
            {`Respondiste ${resumen.respondidas} ${resumen.respondidas === 1 ? 'ficha' : 'fichas'} y ${resumen.bien} te salieron bien.`}
          </Text>
          {resumen.subieron.length > 0 ? (
            <Text style={[texto.cuerpoFicha, { color: c.facil }]}>
              {`Subieron de etapa: ${resumen.subieron
                .map((s) => `${s.en} (${NOMBRES_ETAPA[s.etapa - 1]})`)
                .join(', ')}.`}
            </Text>
          ) : null}
          {resumen.falladas.length > 0 ? (
            <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
              {`Para repasar: ${resumen.falladas.join(', ')}. Volverán pronto.`}
            </Text>
          ) : null}
          {atrasadas > 0 ? (
            <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
              {`Dejé ${atrasadas} repasos para los próximos días, para que no se te acumulen.`}
            </Text>
          ) : null}
        </Cartulina>
        {boton('Volver al inicio', () => router.back(), true)}
      </Animated.View>
    );
  } else if (actual) {
    const ancho = Math.min(zona.ancho, ANCHO_MAXIMO);
    const huecoIA =
      actual.direction === 'producir' && actual.stage === 4 ? huecosIA[actual.id] : undefined;
    const ejercicio = huecoIA
      ? { tipo: 'completar' as const, hueco: huecoIA }
      : ejercicioDe(actual);
    contenido = (
      // La llave cambia con cada ejercicio: así cada uno entra nuevo (y la ficha llega sin voltear).
      <Animated.View key={`${actual.id}-${pos}`} entering={entrada} style={styles.ejercicio}>
        {ejercicio.tipo === 'reconocer' || ejercicio.tipo === 'recordar' ? (
          <EjercicioVoltear
            ficha={actual}
            tipo={ejercicio.tipo}
            ancho={ancho}
            alto={Math.max(220, Math.min(ancho * 1.25, zona.alto - ALTO_DEBAJO))}
            ocupado={ocupado}
            onCalificar={(cal) => void calificar(cal)}
          />
        ) : (
          <EjercicioEscribir
            ficha={actual}
            ejercicio={ejercicio}
            ancho={ancho}
            ocupado={ocupado}
            onCalificar={(cal) => void calificar(cal)}
          />
        )}
      </Animated.View>
    );
  }

  const total = cola?.length ?? 0;

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado
        titulo="Sesión de hoy"
        derecha={
          total > 0 && !terminada ? (
            <Text style={[texto.etiqueta, { color: c.textoSuave }]}>
              {`${Math.min(pos + 1, total)} de ${total}`}
            </Text>
          ) : null
        }
      />
      {total > 0 ? <Progreso hechas={Math.min(pos, total)} total={total} /> : null}
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.zona}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) =>
            setZona({
              ancho: e.nativeEvent.layout.width,
              alto: e.nativeEvent.layout.height,
            })
          }>
          {contenido}
        </ScrollView>
      </KeyboardAvoidingView>
      {falloGuardar ? (
        <Text style={[texto.nota, styles.centrado, { color: c.otraVez }]}>
          No se pudo guardar tu última respuesta.
        </Text>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5], gap: espacio[3] },
  flex: { flex: 1 },
  zona: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: espacio[4],
  },
  ejercicio: { alignSelf: 'stretch', alignItems: 'center' },
  pista: { height: 6, borderRadius: 3, overflow: 'hidden' },
  // Elemento sin hijos y fuera del flujo: animar su ancho no mueve nada más.
  relleno: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  resumen: { alignItems: 'center', gap: espacio[5] },
  aviso: { alignItems: 'center', gap: espacio[4], paddingHorizontal: espacio[4] },
  centrado: { textAlign: 'center' },
  boton: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    paddingHorizontal: espacio[6],
    justifyContent: 'center',
    alignItems: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
