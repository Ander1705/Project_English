import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { FichaSesion } from '@/data/fichas';
import type { Hueco } from '@/domain/ladder';
import {
  CALIFICACION_SUGERIDA,
  revisarRespuesta,
  usaLaPalabra,
  type Revision,
} from '@/domain/respuesta';
import type { Calificacion } from '@/domain/srs';
import { hablar } from '@/services/voz';
import { Cartulina } from '@/ui/Cartulina';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

import { Calificar } from './Calificar';

export type EjercicioEscrito =
  { tipo: 'escribir' } | { tipo: 'completar'; hueco: Hueco } | { tipo: 'crear' };

type Props = {
  ficha: FichaSesion;
  ejercicio: EjercicioEscrito;
  ancho: number;
  ocupado: boolean;
  onCalificar: (calificacion: Calificacion) => void;
};

const CABECERA: Record<EjercicioEscrito['tipo'], string> = {
  escribir: 'Escríbela en inglés',
  completar: 'Completa la frase',
  crear: 'Crea tu propia oración',
};

// Escribir la palabra, completar la frase o crear una oración: escribo, compruebo y califico.
export function EjercicioEscribir({ ficha, ejercicio, ancho, ocupado, onCalificar }: Props) {
  const { c } = useTema();
  const [escrito, setEscrito] = useState('');
  // null = todavía no he comprobado. En "crear" no hay revisión automática: me califico yo.
  const [revision, setRevision] = useState<Revision | 'propia' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const correcta = ejercicio.tipo === 'completar' ? ejercicio.hueco.respuesta : ficha.en;
  const listo = escrito.trim().length > 0;

  const comprobar = () => {
    if (!listo || revision) return;
    if (ejercicio.tipo === 'crear') {
      if (!usaLaPalabra(escrito, ficha.en)) {
        setAviso(`Tu oración tiene que usar "${ficha.en}".`);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      setAviso(null);
      setRevision('propia');
      return;
    }
    const r = revisarRespuesta(escrito, correcta);
    setRevision(r);
    void Haptics.notificationAsync(
      r === 'mal'
        ? Haptics.NotificationFeedbackType.Error
        : Haptics.NotificationFeedbackType.Success,
    );
  };

  const color = { bien: c.facil, casi: c.dificil, mal: c.otraVez, propia: c.texto };
  const resultado =
    revision === 'bien'
      ? '¡Correcto!'
      : revision === 'casi'
        ? `Casi. Se escribe: ${correcta}`
        : revision === 'mal'
          ? `La respuesta era: ${correcta}`
          : revision === 'propia'
            ? ficha.example
              ? `Compárala con este ejemplo: ${ficha.example} ¿Qué tal te salió?`
              : '¿Qué tal te salió?'
            : null;

  return (
    <View style={styles.columna}>
      <Cartulina
        style={{ width: ancho }}
        cabecera={
          <Text style={[texto.etiqueta, { color: c.textoSuave }]}>{CABECERA[ejercicio.tipo]}</Text>
        }>
        {ejercicio.tipo === 'completar' ? (
          <>
            <Text style={[texto.fraseFicha, { color: c.texto }]}>
              {ejercicio.hueco.antes}
              <Text style={{ color: revision ? color[revision] : c.acento }}>
                {revision ? ejercicio.hueco.respuesta : '_____'}
              </Text>
              {ejercicio.hueco.despues}
            </Text>
            <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>{`Pista: ${ficha.es}`}</Text>
          </>
        ) : ejercicio.tipo === 'crear' ? (
          <>
            <Text style={[texto.fraseFicha, { color: c.texto }]}>{ficha.en}</Text>
            <Text style={[texto.cuerpoFicha, { color: c.textoSuave }]}>
              {`${ficha.es}. Escribe una oración tuya que la use.`}
            </Text>
          </>
        ) : (
          <Text style={[texto.fraseFicha, { color: c.texto }]}>{ficha.es}</Text>
        )}
      </Cartulina>

      <TextInput
        value={escrito}
        onChangeText={(t) => {
          setEscrito(t);
          setAviso(null);
        }}
        editable={!revision}
        autoFocus
        placeholder={ejercicio.tipo === 'crear' ? 'Mi oración en inglés…' : 'En inglés…'}
        placeholderTextColor={c.textoSuave}
        accessibilityLabel={CABECERA[ejercicio.tipo]}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        multiline={ejercicio.tipo === 'crear'}
        returnKeyType="done"
        submitBehavior="blurAndSubmit"
        onSubmitEditing={comprobar}
        style={[
          texto.cuerpo,
          styles.entrada,
          { width: ancho, color: c.texto, backgroundColor: c.superficie, borderColor: c.borde },
        ]}
      />

      {aviso ? <Text style={[texto.nota, { color: c.otraVez }]}>{aviso}</Text> : null}

      {revision ? (
        <>
          <View style={[styles.resultado, { width: ancho }]}>
            <Text
              accessibilityLiveRegion="polite"
              style={[texto.cuerpoFuerte, styles.flex, { color: color[revision] }]}>
              {resultado}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Escuchar en inglés"
              onPress={() =>
                void hablar(ejercicio.tipo === 'crear' ? escrito : (ficha.example ?? ficha.en))
              }
              style={({ pressed }) => [styles.botonIcono, pressed && styles.presionado]}>
              <SymbolView
                name={{ ios: 'speaker.wave.2', android: 'volume_up', web: 'volume_up' }}
                tintColor={c.acento}
                size={24}
              />
            </Pressable>
          </View>
          <Calificar
            sugerida={revision === 'propia' ? undefined : CALIFICACION_SUGERIDA[revision]}
            onElegir={onCalificar}
            deshabilitado={ocupado}
          />
        </>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !listo }}
          disabled={!listo}
          onPress={comprobar}
          style={({ pressed }) => [
            styles.boton,
            { width: ancho, backgroundColor: listo ? c.acento : c.pista },
            pressed && styles.presionado,
          ]}>
          <Text style={[texto.boton, { color: listo ? c.sobreAcento : c.textoSuave }]}>
            Comprobar
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  columna: { alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1 },
  entrada: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
    paddingVertical: espacio[3],
  },
  resultado: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  boton: {
    minHeight: tamanos.botonGrande,
    borderRadius: radios.boton,
    justifyContent: 'center',
    alignItems: 'center',
  },
  botonIcono: {
    width: tamanos.botonIcono,
    height: tamanos.botonIcono,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: escalaPresion }] },
});
