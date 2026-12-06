import { SymbolView } from 'expo-symbols';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { necesitaInternet, paisDeVoz, type Voz } from '@/services/voces';
import { callar, elegirVoz, hablar, vocesEnIngles, vozActual } from '@/services/voz';
import { Encabezado } from '@/ui/Encabezado';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto, tiempos } from '@/ui/tokens';

import { AjustesIA } from './AjustesIA';

const FRASE_DE_PRUEBA = 'Hello! Nice to meet you. How are you today?';

// Cada voz se llama por su país y un número ("Voz 2 de Reino Unido"): los nombres de Android
// ("en-us-x-tpf-local") no le dicen nada a nadie.
function nombrar(voces: Voz[]): { voz: Voz; nombre: string; detalle: string }[] {
  const cuenta: Record<string, number> = {};
  return voces.map((voz) => {
    const pais = paisDeVoz(voz);
    cuenta[pais] = (cuenta[pais] ?? 0) + 1;
    const internet = necesitaInternet(voz) ? 'Necesita internet' : 'Funciona sin internet';
    return {
      voz,
      nombre: `Voz ${cuenta[pais]} de ${pais}`,
      detalle: voz.quality === 'Enhanced' ? `${internet}, alta calidad` : internet,
    };
  });
}

export function Ajustes() {
  const { c } = useTema();
  const [voces, setVoces] = useState<Voz[] | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  const [fallo, setFallo] = useState(false);
  const [busquedas, setBusquedas] = useState(0);
  // La lista de voces se ve plegada: solo la elegida, hasta que se toca para cambiarla.
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    let vigente = true;
    Promise.all([vocesEnIngles(), vozActual()])
      .then(([lista, actual]) => {
        if (!vigente) return;
        setVoces(lista);
        setElegida(actual);
        setFallo(false);
      })
      .catch(() => vigente && setFallo(true));
    return () => {
      vigente = false;
    };
  }, [busquedas]);

  useEffect(() => callar, []);

  const probar = (id: string) => {
    setElegida(id);
    elegirVoz(id).then(
      () => setFallo(false),
      () => setFallo(true),
    );
    void hablar(FRASE_DE_PRUEBA);
  };

  // Abre "Texto a voz" de Android, donde se descargan más voces. No todos los celulares lo permiten.
  const abrirVocesDelCelular = () => {
    Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(() => {});
  };

  const botonTexto = (etiqueta: string, alTocar: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={alTocar}
      style={({ pressed }) => [
        styles.boton,
        { borderColor: c.borde, backgroundColor: c.superficie },
        pressed && styles.presionado,
      ]}>
      <Text style={[texto.boton, { color: c.acento }]}>{etiqueta}</Text>
    </Pressable>
  );

  let lista: ReactNode;
  if (fallo && !voces) {
    lista = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, { color: c.texto }]}>
          No pudimos leer las voces del celular.
        </Text>
        {botonTexto('Reintentar', () => setBusquedas((n) => n + 1))}
      </View>
    );
  } else if (!voces) {
    lista = <ActivityIndicator color={c.acento} style={styles.aviso} />;
  } else if (voces.length === 0) {
    lista = (
      <View style={styles.aviso}>
        <Text style={[texto.cuerpo, { color: c.texto }]}>
          Tu celular todavía no tiene voces en inglés. Instálalas con el botón de abajo y vuelve a
          buscar.
        </Text>
        {botonTexto('Buscar otra vez', () => setBusquedas((n) => n + 1))}
      </View>
    );
  } else {
    const nombradas = nombrar(voces);
    const actual = nombradas.find((v) => v.voz.identifier === elegida);
    const linea = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separador };
    lista = (
      <View style={[styles.grupo, { backgroundColor: c.superficie, borderColor: c.borde }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: abierta }}
          accessibilityHint={abierta ? 'Oculta las demás voces' : 'Muestra todas las voces'}
          onPress={() => setAbierta((a) => !a)}
          style={({ pressed }) => [styles.fila, pressed && { backgroundColor: c.acentoSuave }]}>
          <View style={styles.textos}>
            <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>
              {actual?.nombre ?? 'La voz normal del celular'}
            </Text>
            <Text style={[texto.nota, { color: c.textoSuave }]}>
              {abierta
                ? 'Toca una para escucharla y elegirla'
                : `${voces.length} voces para elegir`}
            </Text>
          </View>
          <SymbolView
            name={
              abierta
                ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }
                : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }
            }
            tintColor={c.textoSuave}
            size={24}
          />
        </Pressable>
        {abierta ? (
          <Animated.View entering={FadeIn.duration(tiempos.rapido)}>
            {nombradas.map(({ voz, nombre, detalle }) => {
              const activa = voz.identifier === elegida;
              return (
                <Pressable
                  key={voz.identifier}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: activa }}
                  accessibilityHint="La escuchas y queda elegida para tus fichas"
                  onPress={() => probar(voz.identifier)}
                  style={({ pressed }) => [
                    styles.fila,
                    linea,
                    pressed && { backgroundColor: c.acentoSuave },
                  ]}>
                  <View style={styles.textos}>
                    <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>{nombre}</Text>
                    <Text style={[texto.nota, { color: c.textoSuave }]}>{detalle}</Text>
                  </View>
                  {activa ? (
                    <SymbolView
                      name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                      tintColor={c.acento}
                      size={24}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </Animated.View>
        ) : null}
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <Encabezado titulo="Ajustes" />
      <ScrollView contentContainerStyle={styles.contenido}>
        <Text accessibilityRole="header" style={[texto.encabezado, { color: c.texto }]}>
          Voz en inglés
        </Text>
        <Text style={[texto.cuerpo, { color: c.textoSuave }]}>
          La voz que lee tus fichas. Tócala para ver las demás y escuchar cada una.
        </Text>
        {lista}
        {fallo && voces ? (
          <Text style={[texto.nota, { color: c.otraVez }]}>No se pudo guardar la voz elegida.</Text>
        ) : null}
        <Text style={[texto.nota, { color: c.textoSuave }]}>
          ¿Quieres voces más naturales? En el celular entra a Texto a voz, toca el motor de Google,
          luego Instalar datos de voz, y descarga las de inglés.
        </Text>
        {botonTexto('Abrir voces del celular', abrirVocesDelCelular)}

        <View style={[styles.separador, { backgroundColor: c.separador }]} />
        <AjustesIA />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, paddingHorizontal: espacio[5] },
  contenido: { gap: espacio[3], paddingTop: espacio[4], paddingBottom: espacio[8] },
  grupo: { borderRadius: radios.tarjeta, borderWidth: 1, overflow: 'hidden' },
  fila: {
    minHeight: tamanos.toque + espacio[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    paddingHorizontal: espacio[4],
    paddingVertical: espacio[3],
  },
  textos: { flex: 1, minWidth: 0 },
  separador: { height: StyleSheet.hairlineWidth, marginVertical: espacio[4] },
  aviso: { gap: espacio[3], paddingVertical: espacio[4] },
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
