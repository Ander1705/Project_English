import { useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Db } from '@/data/database';
import { abrirDb } from '@/data/db';
import {
  guardarRepaso,
  listarEtiquetas,
  listarNotas,
  type Etiqueta,
  type FiltroNotas,
} from '@/data/fichas';
import { DIA } from '@/domain/tiempo';
import { callar, hablar } from '@/services/voz';
import { CardStack, type Lado } from '@/ui/CardStack';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

import { fichasDeNotas, revolver, type Direccion, type FichaSolo } from './fichasDeNotas';

const DIRECCIONES: Record<Direccion, { texto: string; siguiente: Direccion }> = {
  enEs: { texto: 'Inglés → Español', siguiente: 'esEn' },
  esEn: { texto: 'Español → Inglés', siguiente: 'mezclado' },
  mezclado: { texto: 'Mezclado', siguiente: 'enEs' },
};

// Un solo filtro a la vez. Es texto (y no un objeto) para que el efecto que carga la lista
// no se repita al tocar otra vez el mismo chip.
type Filtro = 'todas' | 'palabras' | 'frases' | 'dificiles' | 'errores' | `tema:${string}`;

// Mis errores: lo que respondí "Otra vez" en las últimas dos semanas.
const DIAS_ERRORES = 14;

function aConsulta(f: Filtro): FiltroNotas {
  if (f.startsWith('tema:')) return { etiqueta: f.slice(5) };
  if (f === 'palabras') return { tipo: 'palabra' };
  if (f === 'frases') return { tipo: 'frase' };
  if (f === 'dificiles') return { soloDificiles: true };
  if (f === 'errores') return { erroresDesde: Date.now() - DIAS_ERRORES * DIA };
  return {};
}

export function SoloFichas() {
  const { c } = useTema();
  // Revuelto: las fichas al azar y sin calificar, para no mover el calendario de repasos.
  const params = useLocalSearchParams<{ modo?: string; filtro?: string }>();
  const revuelto = params.modo === 'revuelto';
  const [db, setDb] = useState<Db | null>(null);
  const [falloAbrir, setFalloAbrir] = useState(false);
  const [reintentos, setReintentos] = useState(0);
  const [temas, setTemas] = useState<Etiqueta[]>([]);
  const [direccion, setDireccion] = useState<Direccion>('enEs');
  const [filtro, setFiltro] = useState<Filtro>(params.filtro === 'errores' ? 'errores' : 'todas');
  // Cada lista nueva (o "Empezar otra vez") es una pila nueva que arranca desde la primera ficha.
  const [lista, setLista] = useState<{ fichas: FichaSolo[]; vuelta: number } | null>(null);
  const [pasadas, setPasadas] = useState(0);
  const [calificar, setCalificar] = useState(!revuelto);
  const [falloGuardar, setFalloGuardar] = useState(false);
  const [altoZona, setAltoZona] = useState<number | null>(null);

  useEffect(() => {
    let vigente = true;
    abrirDb()
      .then(async (abierta) => {
        const t = await listarEtiquetas(abierta);
        if (!vigente) return;
        setTemas(t);
        setDb(abierta);
      })
      .catch(() => vigente && setFalloAbrir(true));
    return () => {
      vigente = false;
    };
  }, [reintentos]);

  useEffect(() => {
    if (!db) return;
    let vigente = true;
    listarNotas(db, aConsulta(filtro))
      .then((notas) => {
        if (!vigente) return;
        const fichas = fichasDeNotas(notas, direccion);
        setLista((l) => ({
          fichas: revuelto ? revolver(fichas) : fichas,
          vuelta: (l?.vuelta ?? 0) + 1,
        }));
        setPasadas(0);
      })
      .catch(() => vigente && setFalloAbrir(true));
    return () => {
      vigente = false;
    };
    // reintentos: si leer la lista falló, Reintentar debe volver a pedirla.
  }, [db, filtro, direccion, reintentos, revuelto]);

  // Al salir de la pantalla se calla la voz.
  useEffect(() => callar, []);

  const actual = lista?.fichas[pasadas];

  const alPasar = (id: string, lado: Lado) => {
    setPasadas((n) => n + 1);
    if (!calificar || !db) return;
    guardarRepaso(db, id, lado === 'derecha' ? 'bien' : 'otraVez', 'fichas', Date.now())
      .then(() => setFalloGuardar(false))
      .catch(() => setFalloGuardar(true));
  };

  // Primer toque: velocidad normal. Otro toque en la misma ficha: despacio (y luego otra vez normal).
  const ultimaEscuchada = useRef<string | null>(null);
  const escuchar = () => {
    if (!actual) return;
    const lento = ultimaEscuchada.current === actual.id;
    ultimaEscuchada.current = lento ? null : actual.id;
    void hablar(actual.en, lento);
  };

  const empezarOtraVez = () => {
    setLista(
      (l) => l && { fichas: revuelto ? revolver(l.fichas) : l.fichas, vuelta: l.vuelta + 1 },
    );
    setPasadas(0);
  };

  const chip = (etiqueta: string, activo: boolean, alTocar: () => void, clave: string) => (
    <Pressable
      key={clave}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={alTocar}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: activo ? c.acentoSuave : c.superficie,
          borderColor: activo ? c.acento : c.borde,
        },
        pressed && styles.presionado,
      ]}>
      <Text style={[texto.etiqueta, { color: activo ? c.acento : c.textoSuave }]}>{etiqueta}</Text>
    </Pressable>
  );

  let zona: ReactNode;
  if (falloAbrir) {
    zona = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, styles.centrado, { color: c.texto }]}>
          No pudimos abrir tus palabras.
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setFalloAbrir(false);
            setReintentos((n) => n + 1);
          }}
          style={({ pressed }) => [
            styles.boton,
            { backgroundColor: c.acento },
            pressed && styles.presionado,
          ]}>
          <Text style={[texto.boton, { color: c.sobreAcento }]}>Reintentar</Text>
        </Pressable>
      </View>
    );
  } else if (!lista || altoZona === null) {
    zona = (
      <View style={styles.aviso}>
        <ActivityIndicator color={c.acento} />
        <Text style={[texto.cuerpo, { color: c.textoSuave }]}>Preparando tus fichas…</Text>
      </View>
    );
  } else if (lista.fichas.length === 0) {
    zona = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, styles.centrado, { color: c.textoSuave }]}>
          {filtro === 'dificiles'
            ? 'Todavía no tienes palabras difíciles. Una palabra se vuelve difícil cuando se te olvida dos veces.'
            : filtro === 'errores'
              ? 'No fallaste ninguna en las últimas dos semanas. Aquí aparecen las que respondes "Otra vez".'
              : 'No hay palabras aquí todavía.'}
        </Text>
      </View>
    );
  } else {
    zona = (
      <CardStack
        key={lista.vuelta}
        fichas={lista.fichas}
        onPasar={alPasar}
        calificar={calificar}
        altoMaximo={altoZona}
        accionExtra={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Escuchar en inglés"
            accessibilityHint="Toca otra vez para oírla despacio"
            onPress={escuchar}
            style={({ pressed }) => [
              styles.botonIcono,
              styles.conBorde,
              { backgroundColor: c.superficie, borderColor: c.borde },
              pressed && styles.presionado,
            ]}>
            <SymbolView
              name={{ ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' }}
              tintColor={c.acento}
              size={24}
            />
          </Pressable>
        }
        vacio={
          <View style={styles.aviso}>
            <Text style={[texto.cuerpo, styles.centrado, { color: c.texto }]}>
              {`Terminaste estas ${lista.fichas.length} fichas.`}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={empezarOtraVez}
              style={({ pressed }) => [
                styles.boton,
                { backgroundColor: c.acento },
                pressed && styles.presionado,
              ]}>
              <Text style={[texto.boton, { color: c.sobreAcento }]}>Empezar otra vez</Text>
            </Pressable>
          </View>
        }
      />
    );
  }

  const total = lista?.fichas.length ?? 0;

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado
        titulo={revuelto ? 'Revuelto' : 'Solo fichas'}
        derecha={
          revuelto ? undefined : (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: calificar }}
              accessibilityLabel="Calificar"
              onPress={() => setCalificar((v) => !v)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: calificar ? c.acentoSuave : c.superficie,
                  borderColor: calificar ? c.acento : c.borde,
                },
                pressed && styles.presionado,
              ]}>
              <Text style={[texto.etiqueta, { color: calificar ? c.acento : c.textoSuave }]}>
                {calificar ? 'Calificar: sí' : 'Calificar: no'}
              </Text>
            </Pressable>
          )
        }
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chips}
        contentContainerStyle={styles.chipsContenido}>
        {chip(
          DIRECCIONES[direccion].texto,
          true,
          () => setDireccion(DIRECCIONES[direccion].siguiente),
          'direccion',
        )}
        <View style={[styles.separador, { backgroundColor: c.separador }]} />
        {chip('Todas', filtro === 'todas', () => setFiltro('todas'), 'todas')}
        {chip('Palabras', filtro === 'palabras', () => setFiltro('palabras'), 'palabras')}
        {chip('Frases', filtro === 'frases', () => setFiltro('frases'), 'frases')}
        {chip('Difíciles', filtro === 'dificiles', () => setFiltro('dificiles'), 'dificiles')}
        {chip('Mis errores', filtro === 'errores', () => setFiltro('errores'), 'errores')}
        <View style={[styles.separador, { backgroundColor: c.separador }]} />
        {temas.map((t) =>
          chip(
            `${t.name} ${t.total}`,
            filtro === `tema:${t.name}`,
            () => setFiltro(`tema:${t.name}`),
            `tema:${t.name}`,
          ),
        )}
      </ScrollView>

      <Text style={[texto.nota, { color: c.textoSuave }]}>
        {total > 0 ? `Ficha ${Math.min(pasadas + 1, total)} de ${total}` : ' '}
      </Text>

      <View style={styles.zona} onLayout={(e) => setAltoZona(e.nativeEvent.layout.height)}>
        {zona}
      </View>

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
  chips: { flexGrow: 0, marginHorizontal: -espacio[5] },
  chipsContenido: { gap: espacio[2], paddingHorizontal: espacio[5], alignItems: 'center' },
  chip: {
    minHeight: tamanos.toque,
    borderRadius: radios.pildora,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
    justifyContent: 'center',
  },
  separador: { width: 1, alignSelf: 'stretch', marginVertical: espacio[2] },
  zona: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  aviso: { alignItems: 'center', gap: espacio[4], paddingHorizontal: espacio[5] },
  centrado: { textAlign: 'center' },
  boton: {
    minHeight: tamanos.toque,
    borderRadius: radios.boton,
    paddingHorizontal: espacio[5],
    justifyContent: 'center',
    alignItems: 'center',
  },
  botonIcono: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    borderRadius: radios.boton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conBorde: { borderWidth: 1 },
  presionado: { transform: [{ scale: escalaPresion }] },
});
