import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type Ref } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorIA, MENSAJES, pedirIA } from '@/ai';
import { explicar, notaDe, type Significado } from '@/ai/prompts/explicar';
import type { Db } from '@/data/database';
import { abrirDb } from '@/data/db';
import { erroresDeNota, type ErrorCorregido } from '@/data/errores';
import { listarEtiquetas } from '@/data/fichas';
import {
  agregarNota,
  borrarNota,
  buscarRepetida,
  detalleNota,
  editarNota,
  indiceDeTemas,
  NIVELES,
  type DetalleNota,
  type FilaCuaderno,
  type Nivel,
} from '@/data/notas';
import { ETAPA_MAXIMA, NOMBRES_ETAPA } from '@/domain/ladder';
import { crearIndice, sugerirTemas, type IndiceTemas } from '@/domain/temas';
import { diasHasta } from '@/domain/tiempo';
import { Chip } from '@/ui/Chip';
import { Encabezado } from '@/ui/Encabezado';
import { Presionable } from '@/ui/Presionable';
import { useTema } from '@/ui/tema';
import { espacio, radios, tamanos, texto, tiempos } from '@/ui/tokens';

function cuandoToca(proxima: number | null): string {
  if (proxima === null) return 'Todavía no la has estudiado.';
  const dias = diasHasta(proxima, Date.now());
  if (dias <= 0) return 'Próximo repaso: hoy.';
  if (dias === 1) return 'Próximo repaso: mañana.';
  return `Próximo repaso: en ${dias} días.`;
}

// Un campo de texto con su etiqueta arriba.
function Campo({
  etiqueta,
  ref,
  ...props
}: TextInputProps & { etiqueta: string; ref?: Ref<TextInputInstance> }) {
  const { c } = useTema();
  return (
    <View style={styles.campo}>
      <Text style={[texto.etiqueta, { color: c.textoSuave }]}>{etiqueta}</Text>
      <TextInput
        ref={ref}
        placeholderTextColor={c.textoSuave}
        autoCapitalize="none"
        accessibilityLabel={etiqueta}
        {...props}
        style={[
          texto.cuerpo,
          styles.entrada,
          { color: c.texto, backgroundColor: c.superficie, borderColor: c.borde },
        ]}
      />
    </View>
  );
}

const unicos = (lista: string[]) =>
  lista.filter((t, i) => lista.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i);

export function FormNota() {
  // en, es, ejemplo y nivel llegan llenos desde Buscar (un significado del diccionario).
  const params = useLocalSearchParams<{
    id?: string;
    en?: string;
    es?: string;
    ejemplo?: string;
    nivel?: string;
    notas?: string;
  }>();
  const id = params.id ?? null;
  const { c } = useTema();
  const [db, setDb] = useState<Db | null>(null);
  const [fallo, setFallo] = useState(false);
  const [indice, setIndice] = useState<IndiceTemas>(() => crearIndice([]));
  const [temasGuardados, setTemasGuardados] = useState<string[]>([]);
  const [detalle, setDetalle] = useState<DetalleNota | null>(null);
  const [errores, setErrores] = useState<ErrorCorregido[]>([]);

  const [en, setEn] = useState(params.en ?? '');
  const [es, setEs] = useState(params.es ?? '');
  const [ejemplo, setEjemplo] = useState(params.ejemplo ?? '');
  const [comentario, setComentario] = useState(params.notas ?? '');
  const [nivel, setNivel] = useState<Nivel>(NIVELES.find((n) => n === params.nivel) ?? 'A1');
  // null = los temas que sugiere la app; en cuanto toco uno, la lista pasa a ser mía.
  const [elegidos, setElegidos] = useState<string[] | null>(null);
  const [buscaTema, setBuscaTema] = useState('');
  const [verMas, setVerMas] = useState(Boolean(params.ejemplo || params.notas));
  const [repetida, setRepetida] = useState<FilaCuaderno | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [traduciendo, setTraduciendo] = useState(false);
  // Los significados que trajo la IA, para cambiar al de la clase con un toque.
  const [otros, setOtros] = useState<Significado[]>([]);
  // Lo último que puso la IA en ejemplo y nota: eso se puede reemplazar; lo que escribí yo, no.
  const deIA = useRef({ ejemplo: '', comentario: '' });
  const campoEs = useRef<TextInputInstance>(null);
  const campoEn = useRef<TextInputInstance>(null);

  // La base, lo que hace falta para sugerir temas y, si se está editando, la palabra.
  useEffect(() => {
    let vigente = true;
    (async () => {
      const abierta = await abrirDb();
      const [ind, temas, nota, corregidos] = await Promise.all([
        indiceDeTemas(abierta),
        listarEtiquetas(abierta),
        id ? detalleNota(abierta, id) : Promise.resolve(null),
        id ? erroresDeNota(abierta, id) : Promise.resolve([]),
      ]);
      if (!vigente) return;
      setErrores(corregidos);
      setIndice(ind);
      setTemasGuardados(temas.map((t) => t.name));
      if (nota) {
        setDetalle(nota);
        setEn(nota.en);
        setEs(nota.es);
        setEjemplo(nota.example ?? '');
        setComentario(nota.comment ?? '');
        setNivel(nota.level);
        setElegidos(nota.temas);
      }
      setDb(abierta);
    })().catch(() => vigente && setFallo(true));
    return () => {
      vigente = false;
    };
  }, [id]);

  // Avisa si esa palabra ya está guardada (se puede guardar igual: "right" = derecha o correcto).
  useEffect(() => {
    if (!db || !en.trim()) return;
    let vigente = true;
    buscarRepetida(db, en, id)
      .then((r) => vigente && setRepetida(r))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [db, en, id]);

  const repetidaVisible = en.trim() ? repetida : null;
  const sugerencia = sugerirTemas(en, es, indice);
  const automaticos = [...sugerencia.vocabulario.slice(0, 1), ...sugerencia.gramatica];
  const temas = elegidos ?? automaticos;
  // Primero los elegidos, luego las otras sugerencias para tocarlas si sirven.
  const opciones = unicos([...temas, ...sugerencia.vocabulario.slice(1), ...sugerencia.gramatica]);
  const buscado = buscaTema.trim();
  const parecidos = buscado
    ? temasGuardados.filter(
        (t) =>
          t.toLowerCase().includes(buscado.toLowerCase()) &&
          !opciones.some((o) => o.toLowerCase() === t.toLowerCase()),
      )
    : [];
  const existe = temasGuardados.some((t) => t.toLowerCase() === buscado.toLowerCase());

  const alternar = (tema: string) =>
    setElegidos((antes) => {
      const base = antes ?? automaticos;
      return base.includes(tema) ? base.filter((t) => t !== tema) : [...base, tema];
    });

  const agregarTema = (tema: string) => {
    setElegidos((antes) => unicos([...(antes ?? automaticos), tema]));
    setBuscaTema('');
  };

  const listo = Boolean(db && en.trim() && es.trim() && !guardando && !traduciendo);
  // Escribí solo un idioma: el botón principal traduce el otro (tarea 3.2, decisión 29).
  const falta =
    !db || guardando || traduciendo
      ? null
      : en.trim() && !es.trim()
        ? 'es'
        : !en.trim() && es.trim()
          ? 'en'
          : null;

  const aplicar = (s: Significado) => {
    const reemplazable = (antes: string, previo: string) => !antes.trim() || antes === previo;
    const ejemplo = s.ejemplos[0]?.en ?? '';
    const nota = notaDe(s);
    setEn(s.en);
    setEs(s.es);
    setNivel(s.nivel);
    setEjemplo((antes) => (reemplazable(antes, deIA.current.ejemplo) ? ejemplo : antes));
    setComentario((antes) => (reemplazable(antes, deIA.current.comentario) ? nota : antes));
    deIA.current = { ejemplo, comentario: nota };
    if (ejemplo || nota) setVerMas(true);
  };

  const traducir = () => {
    setTraduciendo(true);
    setAviso(null);
    pedirIA(explicar, en.trim() || es.trim())
      .then(({ significados }) => {
        const [primero] = significados;
        if (!primero) {
          setAviso({ texto: 'No encontré esa palabra. Revisa cómo se escribe.', error: true });
          return;
        }
        aplicar(primero);
        setOtros(significados);
      })
      .catch((e: unknown) =>
        setAviso({
          texto: `${e instanceof ErrorIA ? e.message : MENSAJES.red} También puedes escribir la traducción tú.`,
          error: true,
        }),
      )
      .finally(() => setTraduciendo(false));
  };

  const guardar = async () => {
    if (!db || !listo) return;
    setGuardando(true);
    const datos = { en, es, example: ejemplo, comment: comentario, level: nivel, temas };
    try {
      if (id) {
        await editarNota(db, id, datos, Date.now());
        router.back();
        return;
      }
      await agregarNota(db, datos, Date.now());
      setAviso({
        texto: `Guardaste "${en.trim()}"${temas.length ? ` en ${temas.join(' y ')}` : ''}.`,
        error: false,
      });
      // Lista para la siguiente: la nueva ya cuenta para sugerir temas.
      setEn('');
      setEs('');
      setEjemplo('');
      setComentario('');
      setElegidos(null);
      setOtros([]);
      campoEn.current?.focus();
      // Si esto falla, la palabra igual quedó guardada: solo se pierde la sugerencia más fresca.
      Promise.all([indiceDeTemas(db), listarEtiquetas(db)])
        .then(([ind, guardados]) => {
          setIndice(ind);
          setTemasGuardados(guardados.map((t) => t.name));
        })
        .catch(() => {});
    } catch {
      setAviso({ texto: 'No se pudo guardar. Intenta otra vez.', error: true });
    } finally {
      setGuardando(false);
    }
  };

  const borrar = () => {
    if (!db || !id) return;
    Alert.alert(`¿Borrar "${en.trim()}"?`, 'Se borra junto con lo que has estudiado de ella.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () => {
          borrarNota(db, id)
            .then(() => router.back())
            .catch(() => setAviso({ texto: 'No se pudo borrar.', error: true }));
        },
      },
    ]);
  };

  const chip = (etiqueta: string, activo: boolean, alTocar: () => void, clave: string) => (
    <Chip key={clave} rol="checkbox" etiqueta={etiqueta} activo={activo} onPress={alTocar} />
  );

  if (fallo) {
    return (
      <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
        <Encabezado titulo={id ? 'Editar' : 'Agregar'} />
        <Text style={[texto.cuerpo, { color: c.texto }]}>No pudimos abrir tu cuaderno.</Text>
      </SafeAreaView>
    );
  }
  if (id && !detalle) {
    return (
      <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
        <Encabezado titulo="Editar" />
        <ActivityIndicator color={c.acento} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado titulo={id ? 'Editar' : 'Agregar'} />
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
          <Campo
            etiqueta="En inglés"
            ref={campoEn}
            value={en}
            onChangeText={(t) => {
              setEn(t);
              setAviso(null);
            }}
            placeholder="car, Nice to meet you…"
            autoFocus={!id && !params.en}
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => campoEs.current?.focus()}
          />
          {repetidaVisible ? (
            <Pressable
              accessibilityRole="link"
              onPress={() =>
                router.replace({ pathname: '/nota', params: { id: repetidaVisible.id } })
              }>
              <Text style={[texto.nota, { color: c.dificil }]}>
                {`Ya la tienes: ${repetidaVisible.en} = ${repetidaVisible.es}. Toca para verla.`}
              </Text>
            </Pressable>
          ) : null}

          <Campo
            etiqueta="En español"
            ref={campoEs}
            value={es}
            onChangeText={setEs}
            placeholder="carro… (o déjalo vacío y la IA traduce)"
            autoFocus={Boolean(params.en) && !params.es}
            returnKeyType="done"
            onSubmitEditing={() => (falta ? traducir() : void guardar())}
          />
          {otros.length > 1 && en.trim() && es.trim() ? (
            <View style={styles.campo}>
              <Text style={[texto.etiqueta, { color: c.textoSuave }]}>¿Es otro significado?</Text>
              <View style={styles.chips}>
                {otros.map((o, i) => (
                  <Chip
                    key={i}
                    etiqueta={`${o.en} = ${o.es}`}
                    activo={o.en === en && o.es === es}
                    onPress={() => aplicar(o)}
                  />
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.campo}>
            <Text style={[texto.etiqueta, { color: c.textoSuave }]}>Tema</Text>
            {opciones.length === 0 && en.trim() ? (
              <Text style={[texto.nota, { color: c.textoSuave }]}>
                No la reconocí en ningún tema. Escribe uno nuevo abajo o déjala sin tema.
              </Text>
            ) : null}
            <View style={styles.chips}>
              {opciones.map((t) => chip(t, temas.includes(t), () => alternar(t), t))}
            </View>
            <TextInput
              value={buscaTema}
              onChangeText={setBuscaTema}
              placeholder="Otro tema: busca o escribe uno nuevo"
              placeholderTextColor={c.textoSuave}
              accessibilityLabel="Otro tema"
              returnKeyType="done"
              onSubmitEditing={() => buscado && agregarTema(buscado)}
              style={[
                texto.cuerpo,
                styles.entrada,
                { color: c.texto, backgroundColor: c.superficie, borderColor: c.borde },
              ]}
            />
            {buscado ? (
              <View style={styles.chips}>
                {parecidos.slice(0, 8).map((t) => chip(t, false, () => agregarTema(t), t))}
                {existe ? null : chip(`Crear "${buscado}"`, false, () => agregarTema(buscado), '+')}
              </View>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: verMas }}
            onPress={() => setVerMas((v) => !v)}
            style={styles.enlace}>
            <Text style={[texto.etiqueta, { color: c.acento }]}>
              {verMas ? 'Menos detalles' : 'Más detalles: ejemplo, nivel y nota'}
            </Text>
          </Pressable>
          {verMas ? (
            <Animated.View
              entering={FadeIn.duration(tiempos.normal)}
              exiting={FadeOut.duration(tiempos.rapido)}
              style={styles.grupo}>
              <Campo
                etiqueta="Ejemplo (la frase de clase)"
                value={ejemplo}
                onChangeText={setEjemplo}
                placeholder="My car is red."
                autoCapitalize="sentences"
                autoCorrect={false}
                multiline
              />
              <View style={styles.campo}>
                <Text style={[texto.etiqueta, { color: c.textoSuave }]}>Nivel</Text>
                <View style={styles.chips}>
                  {NIVELES.filter((n, i) => i < 3 || n === nivel).map((n) =>
                    chip(n, nivel === n, () => setNivel(n), n),
                  )}
                </View>
              </View>
              <Campo
                etiqueta="Nota para mí"
                value={comentario}
                onChangeText={setComentario}
                placeholder='Se pronuncia "car", sin la r fuerte'
                autoCapitalize="sentences"
                multiline
              />
            </Animated.View>
          ) : null}

          {/* Lo de abajo baja o sube suave cuando se abren o cierran los detalles. */}
          <Animated.View layout={LinearTransition.duration(tiempos.normal)} style={styles.grupo}>
            {aviso ? (
              // Cada aviso nuevo ("Guardaste…") entra con un fundido.
              <Animated.Text
                key={aviso.texto}
                entering={FadeIn.duration(tiempos.normal)}
                accessibilityLiveRegion="polite"
                style={[texto.nota, { color: aviso.error ? c.otraVez : c.facil }]}>
                {aviso.texto}
              </Animated.Text>
            ) : null}

            <Presionable
              accessibilityRole="button"
              accessibilityState={{ disabled: !(listo || falta), busy: traduciendo }}
              disabled={!(listo || falta)}
              onPress={() => (falta ? traducir() : void guardar())}
              style={[styles.boton, { backgroundColor: listo || falta ? c.acento : c.pista }]}>
              <Text style={[texto.boton, { color: listo || falta ? c.sobreAcento : c.textoSuave }]}>
                {traduciendo
                  ? 'Traduciendo…'
                  : falta === 'es'
                    ? 'Traducir al español'
                    : falta === 'en'
                      ? 'Traducir al inglés'
                      : id
                        ? 'Guardar cambios'
                        : 'Guardar'}
              </Text>
            </Presionable>

            {detalle ? (
              <View style={[styles.datos, { backgroundColor: c.superficie, borderColor: c.borde }]}>
                <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>
                  {`Etapa ${detalle.stage} de ${ETAPA_MAXIMA}: ${NOMBRES_ETAPA[detalle.stage - 1]}`}
                </Text>
                <Text style={[texto.nota, { color: c.textoSuave }]}>
                  {cuandoToca(detalle.proxima)}
                </Text>
                <Text style={[texto.nota, { color: c.textoSuave }]}>
                  {`${detalle.aciertos} ${detalle.aciertos === 1 ? 'acierto' : 'aciertos'} y ${
                    detalle.fallos
                  } ${detalle.fallos === 1 ? 'fallo' : 'fallos'}.`}
                </Text>
              </View>
            ) : null}

            {errores.length > 0 ? (
              <View style={[styles.datos, { backgroundColor: c.superficie, borderColor: c.borde }]}>
                <Text accessibilityRole="header" style={[texto.cuerpoFuerte, { color: c.texto }]}>
                  Oraciones que te corrigió la IA
                </Text>
                {errores.map((e) => (
                  <View key={e.id} style={styles.error}>
                    <Text
                      accessibilityLabel={`Escribiste: ${e.written}`}
                      style={[texto.nota, styles.tachado, { color: c.textoSuave }]}>
                      {e.written}
                    </Text>
                    <Text style={[texto.cuerpoFuerte, { color: c.facil }]}>{e.corrected}</Text>
                    <Text style={[texto.nota, { color: c.texto }]}>{e.explanation}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {id ? (
              <Pressable accessibilityRole="button" onPress={borrar} style={styles.enlace}>
                <Text style={[texto.etiqueta, { color: c.otraVez }]}>Borrar esta palabra</Text>
              </Pressable>
            ) : null}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5] },
  flex: { flex: 1 },
  contenido: { gap: espacio[4], paddingTop: espacio[4], paddingBottom: espacio[10] },
  campo: { gap: espacio[2] },
  grupo: { gap: espacio[4] },
  entrada: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
    paddingVertical: espacio[3],
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
  enlace: { minHeight: tamanos.toque, justifyContent: 'center' },
  boton: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    justifyContent: 'center',
    alignItems: 'center',
  },
  datos: { borderRadius: radios.tarjeta, borderWidth: 1, padding: espacio[4], gap: espacio[1] },
  error: { gap: espacio[1], paddingTop: espacio[2] },
  tachado: { textDecorationLine: 'line-through' },
});
