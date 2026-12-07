import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeInRight,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pedirIA } from '@/ai';
import { frases } from '@/ai/prompts/frases';
import type { Db } from '@/data/database';
import { abrirDb } from '@/data/db';
import { guardarRepaso, palabrasConocidas, sesionDeHoy, type FichaSesion } from '@/data/fichas';
import { notasConTema } from '@/data/niveles';
import { repasosPorDia } from '@/data/progreso';
import { ejercicioDe, huecoEnFrase, NOMBRES_ETAPA, type Hueco } from '@/domain/ladder';
import { opcionesPara, type NotaPrueba } from '@/domain/niveles';
import { racha } from '@/domain/progreso';
import { reencolar } from '@/domain/session';
import type { Calificacion } from '@/domain/srs';
import { diaBogota } from '@/domain/tiempo';
import { callar } from '@/services/voz';
import { Cartulina } from '@/ui/Cartulina';
import { BarraProgreso } from '@/ui/BarraProgreso';
import { Boton } from '@/ui/Boton';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { espacio, radios, resortes, texto, tiempos } from '@/ui/tokens';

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
// Lo que ocupan las 4 opciones (dos filas) debajo de la ficha.
const ALTO_OPCIONES = 130;

// Las 4 respuestas de cada ficha: en español si se ve el inglés (reconocer), en inglés si al revés.
function opcionesDe(fichas: FichaSesion[], notas: NotaPrueba[]): Record<string, string[]> {
  const porId = new Map(notas.map((n) => [n.id, n]));
  return Object.fromEntries(
    fichas.map((f) => {
      const nota = porId.get(f.note_id) ?? { id: f.note_id, en: f.en, es: f.es, tema: null };
      return [f.id, opcionesPara(nota, notas, f.direction === 'reconocer')];
    }),
  );
}

const entrada = FadeInRight.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);
const entradaResumen = FadeInDown.springify(resortes.entrada.duration).dampingRatio(
  resortes.entrada.dampingRatio,
);

// La racha llega un momento después del resumen y se asienta con un rebote corto (una vez al día).
// Con movimiento reducido, Reanimated la deja en su sitio sin animar.
const rachaConRebote = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ scale: 0.85 }] },
    animations: {
      opacity: withDelay(tiempos.lento, withTiming(1, { duration: tiempos.rapido })),
      transform: [{ scale: withDelay(tiempos.lento, withSpring(1, resortes.rebote)) }],
    },
  };
};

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
  // La racha antes de empezar y al terminar: si hoy es el primer día que estudio, sube.
  const rachaAntes = useRef(0);
  const [rachaFinal, setRachaFinal] = useState<{ dias: number; subio: boolean } | null>(null);
  // Las 4 respuestas para elegir en "Reconocer" y "Recordar", por ficha.
  const [opciones, setOpciones] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let vigente = true;
    (async () => {
      const abierta = await abrirDb();
      const [sesion, notas, repasos] = await Promise.all([
        sesionDeHoy(abierta, Date.now()),
        notasConTema(abierta),
        repasosPorDia(abierta),
      ]);
      if (!vigente) return;
      rachaAntes.current = racha(repasos.keys(), diaBogota(Date.now())).actual;
      setDb(abierta);
      setOpciones(opcionesDe(sesion.fichas, notas));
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

  // Una vibración de logro al terminar, una sola vez, y la racha de hoy.
  useEffect(() => {
    if (!terminada || !db) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    repasosPorDia(db)
      .then((repasos) => {
        const dias = racha(repasos.keys(), diaBogota(Date.now())).actual;
        setRachaFinal({ dias, subio: dias > rachaAntes.current });
      })
      .catch(() => {});
  }, [terminada, db]);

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

  let contenido: ReactNode;
  if (fallo) {
    contenido = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, { color: c.texto }]}>No pudimos preparar tu sesión.</Text>
        <Boton etiqueta="Volver" onPress={() => router.back()} principal grande />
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
        <Boton
          etiqueta="Ir a Solo fichas"
          onPress={() => router.replace('/fichas')}
          principal
          grande
        />
      </View>
    );
  } else if (terminada) {
    contenido = (
      <Animated.View entering={entradaResumen} style={styles.resumen}>
        {rachaFinal && rachaFinal.dias > 0 ? (
          <Animated.View
            entering={rachaConRebote}
            accessibilityLiveRegion="polite"
            style={[styles.racha, { backgroundColor: c.acentoSuave }]}>
            <SymbolView
              name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'whatshot' }}
              tintColor={c.acento}
              size={26}
            />
            <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>
              {`${rachaFinal.subio ? '¡Tu racha sube a' : 'Llevas'} ${rachaFinal.dias} ${
                rachaFinal.dias === 1 ? 'día' : 'días'
              }${rachaFinal.subio ? '!' : ' seguidos.'}`}
            </Text>
          </Animated.View>
        ) : null}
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
        <Boton etiqueta="Volver al inicio" onPress={() => router.back()} principal grande />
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
            alto={Math.max(
              220,
              Math.min(
                ancho * 1.25,
                zona.alto - ALTO_DEBAJO - (opciones[actual.id] ? ALTO_OPCIONES : 0),
              ),
            )}
            ocupado={ocupado}
            opciones={opciones[actual.id]}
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
      {total > 0 ? <BarraProgreso hechas={Math.min(pos, total)} total={total} /> : null}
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
  resumen: { alignItems: 'center', gap: espacio[5] },
  racha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[2],
    paddingHorizontal: espacio[4],
    paddingVertical: espacio[2],
    borderRadius: radios.pildora,
  },
  aviso: { alignItems: 'center', gap: espacio[4], paddingHorizontal: espacio[4] },
  centrado: { textAlign: 'center' },
});
