import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ErrorIA, MENSAJES, pedirIA } from '@/ai';
import { corregir, type Correccion } from '@/ai/prompts/corregir';
import { abrirDb } from '@/data/db';
import { guardarError } from '@/data/errores';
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
import { BotonEscuchar } from '@/ui/BotonEscuchar';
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
export function EjercicioEscribir({
  ficha,
  ejercicio: inicial,
  ancho,
  ocupado,
  onCalificar,
}: Props) {
  const { c } = useTema();
  // El ejercicio queda fijo al aparecer: si la frase de la IA llega mientras respondo, no cambia
  // bajo mis dedos (sirve para la próxima vez que salga la palabra).
  const [ejercicio] = useState(inicial);
  const [escrito, setEscrito] = useState('');
  // null = todavía no he comprobado. En "crear" la revisa la IA (si está configurada) y me califico yo.
  const [revision, setRevision] = useState<Revision | 'propia' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [correccion, setCorreccion] = useState<Correccion | null>(null);
  // Por qué la IA no pudo revisarla (sin clave, sin internet…): igual me califico yo.
  const [sinIA, setSinIA] = useState<string | null>(null);

  const correcta = ejercicio.tipo === 'completar' ? ejercicio.hueco.respuesta : ficha.en;
  const listo = escrito.trim().length > 0 && !revisando;

  // La IA corrige mi oración; si estaba mal, el error queda en Mis errores.
  const revisarConIA = () => {
    setRevisando(true);
    pedirIA(corregir, { en: ficha.en, es: ficha.es, oracion: escrito })
      .then((r) => {
        setCorreccion(r);
        void Haptics.notificationAsync(
          r.bien
            ? Haptics.NotificationFeedbackType.Success
            : Haptics.NotificationFeedbackType.Warning,
        );
        if (r.bien) return;
        // Si no se guarda, la corrección igual se ve: solo falta en Mis errores.
        abrirDb()
          .then((db) =>
            guardarError(
              db,
              {
                noteId: ficha.note_id,
                escrita: escrito.trim(),
                corregida: r.corregida,
                explicacion: r.explicacion,
              },
              Date.now(),
            ),
          )
          .catch(() => {});
      })
      .catch((e: unknown) => setSinIA(e instanceof ErrorIA ? e.message : MENSAJES.red))
      .finally(() => {
        setRevisando(false);
        setRevision('propia');
      });
  };

  const comprobar = () => {
    if (!listo || revision) return;
    if (ejercicio.tipo === 'crear') {
      if (!usaLaPalabra(escrito, ficha.en)) {
        setAviso(`Tu oración tiene que usar "${ficha.en}".`);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      setAviso(null);
      revisarConIA();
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

  const color = {
    bien: c.facil,
    casi: c.dificil,
    mal: c.otraVez,
    propia: correccion ? (correccion.bien ? c.facil : c.dificil) : c.texto,
  };
  const resultado =
    revision === 'bien'
      ? '¡Correcto!'
      : revision === 'casi'
        ? `Casi. Se escribe: ${correcta}`
        : revision === 'mal'
          ? `La respuesta era: ${correcta}`
          : correccion?.bien
            ? '¡Tu oración está bien!'
            : correccion
              ? `Así queda mejor: ${correccion.corregida}`
              : ficha.example
                ? `Compárala con este ejemplo: ${ficha.example} ¿Qué tal te salió?`
                : '¿Qué tal te salió?';
  // La que suena al tocar 🔊: la corregida si la IA la arregló.
  const paraEscuchar =
    ejercicio.tipo === 'crear' ? (correccion?.corregida ?? escrito) : (ficha.example ?? ficha.en);
  const sugerida =
    revision === 'propia'
      ? correccion
        ? CALIFICACION_SUGERIDA[correccion.bien ? 'bien' : 'casi']
        : undefined
      : revision
        ? CALIFICACION_SUGERIDA[revision]
        : undefined;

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
        editable={!revision && !revisando}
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
            <BotonEscuchar onPress={() => void hablar(paraEscuchar)} />
          </View>
          {correccion ? (
            <Text style={[texto.cuerpo, { width: ancho, color: c.texto }]}>
              {correccion.bien
                ? correccion.explicacion
                : `${correccion.explicacion} Quedó en Mis errores para repasarla.`}
            </Text>
          ) : null}
          {ejercicio.tipo === 'completar' && ejercicio.hueco.traduccion ? (
            <Text style={[texto.nota, { width: ancho, color: c.textoSuave }]}>
              {`Significa: ${ejercicio.hueco.traduccion}`}
            </Text>
          ) : null}
          {sinIA ? (
            <Text style={[texto.nota, { width: ancho, color: c.textoSuave }]}>
              {`La IA no la revisó: ${sinIA}`}
            </Text>
          ) : null}
          <Calificar sugerida={sugerida} onElegir={onCalificar} deshabilitado={ocupado} />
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
            {revisando ? 'La IA está revisando…' : 'Comprobar'}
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
  presionado: { transform: [{ scale: escalaPresion }] },
});
