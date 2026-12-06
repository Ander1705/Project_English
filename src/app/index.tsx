import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CardStack, type DatosFicha, type Lado } from '@/ui/CardStack';
import { useTema } from '@/ui/tema';
import { espacio, radios, tamanos, texto } from '@/ui/tokens';

const FICHAS_DEMO: DatosFicha[] = [
  {
    id: '1',
    frente: {
      idioma: 'Inglés',
      texto: 'echo',
      ejemplo: 'Listen to the echo.',
    },
    reverso: { idioma: 'Español', texto: 'eco' },
  },
  {
    id: '2',
    frente: {
      idioma: 'Inglés',
      texto: 'kitchen',
      ejemplo: 'The kitchen is small.',
    },
    reverso: { idioma: 'Español', texto: 'cocina' },
  },
  {
    id: '3',
    frente: { idioma: 'Inglés', texto: 'How old are you?' },
    reverso: { idioma: 'Español', texto: '¿Cuántos años tienes?' },
  },
  {
    id: '4',
    frente: {
      idioma: 'Inglés',
      texto: 'get up',
      ejemplo: 'I get up at six.',
    },
    reverso: { idioma: 'Español', texto: 'levantarse' },
  },
  {
    id: '5',
    frente: {
      idioma: 'Inglés',
      texto: 'Wednesday',
      ejemplo: 'See you on Wednesday.',
    },
    reverso: { idioma: 'Español', texto: 'miércoles' },
  },
  {
    id: '6',
    frente: {
      idioma: 'Inglés',
      texto: 'breakfast',
      ejemplo: 'Breakfast is ready.',
    },
    reverso: { idioma: 'Español', texto: 'desayuno' },
  },
  {
    id: '7',
    frente: {
      idioma: 'Inglés',
      texto: 'brother',
      ejemplo: 'My brother is tall.',
    },
    reverso: { idioma: 'Español', texto: 'hermano' },
  },
  {
    id: '8',
    frente: { idioma: 'Inglés', texto: 'Nice to meet you.' },
    reverso: { idioma: 'Español', texto: 'Mucho gusto.' },
  },
];

// Pantalla demo de la Fase 1.1 para probar la pila animada de fichas.
export default function Inicio() {
  const { c } = useTema();
  const [calificar, setCalificar] = useState(true);
  const [sabias, setSabias] = useState(0);
  const [repasar, setRepasar] = useState(0);
  const [intento, setIntento] = useState(0);

  const manejarPasar = (_id: string, lado: Lado) => {
    if (lado === 'derecha') {
      setSabias((n) => n + 1);
    } else {
      setRepasar((n) => n + 1);
    }
  };

  const reiniciar = () => {
    setSabias(0);
    setRepasar(0);
    setIntento((n) => n + 1);
  };

  return (
    <SafeAreaView style={[styles.pantalla, { backgroundColor: c.fondo }]}>
      <View style={styles.encabezado}>
        <Text style={[texto.titulo, styles.titulo, { color: c.texto }]}>Solo fichas</Text>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: calificar }}
          accessibilityLabel="Calificar"
          onPress={() => setCalificar((v) => !v)}
          style={[
            styles.pildora,
            {
              backgroundColor: calificar ? c.acentoSuave : c.superficie,
              borderColor: calificar ? c.acento : c.borde,
            },
          ]}>
          <Text style={[texto.etiqueta, { color: calificar ? c.acento : c.textoSuave }]}>
            {calificar ? 'Calificar: sí' : 'Calificar: no'}
          </Text>
        </Pressable>
      </View>

      <Text style={[texto.nota, { color: c.textoSuave }]}>
        {`Sabías: ${sabias}. Repasar: ${repasar}.`}
      </Text>

      <View style={styles.zonaPila}>
        <CardStack
          key={intento}
          fichas={FICHAS_DEMO}
          onPasar={manejarPasar}
          calificar={calificar}
          vacio={
            <View style={styles.vacio}>
              <Text style={[texto.cuerpo, { color: c.texto }]}>Terminaste las fichas.</Text>
              <Pressable
                accessibilityRole="button"
                onPress={reiniciar}
                style={[styles.botonReiniciar, { backgroundColor: c.acento }]}>
                <Text style={[texto.boton, { color: c.sobreAcento }]}>Empezar otra vez</Text>
              </Pressable>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    paddingHorizontal: espacio[5],
    paddingTop: espacio[5],
    paddingBottom: espacio[4],
    gap: espacio[3],
  },
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: espacio[3],
  },
  titulo: {
    flex: 1,
    minWidth: 0,
  },
  pildora: {
    minHeight: tamanos.toque,
    borderRadius: radios.pildora,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  zonaPila: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  vacio: {
    alignItems: 'center',
    gap: espacio[4],
  },
  botonReiniciar: {
    minHeight: tamanos.toque,
    borderRadius: radios.boton,
    paddingHorizontal: espacio[5],
    paddingVertical: espacio[3],
    justifyContent: 'center',
    alignItems: 'center',
  },
});
