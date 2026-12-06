import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { ErrorIA, MENSAJES, pedirIA, PROVEEDORES } from '@/ai';
import { probar } from '@/ai/prompts/probar';
import type { IdProveedor } from '@/ai/tipos';
import { guardarAjuste } from '@/data/database';
import { abrirDb } from '@/data/db';
import { ajustesIA, gastoDelMes } from '@/data/ia';
import { esGratis, formatoCop } from '@/domain/cost';
import { borrarClave, guardarClave, leerClave } from '@/services/claves';
import { Chip } from '@/ui/Chip';
import { useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

type Prueba = { estado: 'probando' } | { estado: 'listo'; texto: string; bien: boolean };

// Ajustes › Inteligencia artificial: proveedor, clave (cifrada), probar conexión y gasto del mes.
export function AjustesIA() {
  const { c } = useTema();
  const [id, setId] = useState<IdProveedor | null>(null);
  // Los últimos 4 caracteres de la clave guardada, para reconocerla sin mostrarla.
  const [final, setFinal] = useState<string | null>(null);
  const [escrita, setEscrita] = useState('');
  const [prueba, setPrueba] = useState<Prueba | null>(null);
  const [gasto, setGasto] = useState<{ cop: number; llamadas: number } | null>(null);
  const [tope, setTope] = useState('');
  const [tasa, setTasa] = useState('');
  const [fallo, setFallo] = useState(false);
  // Sube después de cada cambio para volver a leer todo de la base y del llavero.
  const [lecturas, setLecturas] = useState(0);
  const releer = () => setLecturas((n) => n + 1);

  useEffect(() => {
    let vigente = true;
    (async () => {
      const db = await abrirDb();
      const [ajustes, g, clave] = await Promise.all([
        ajustesIA(db),
        gastoDelMes(db, Date.now()),
        leerClave('gemini'),
      ]);
      if (!vigente) return;
      setId(ajustes.proveedor === 'simulado' ? 'simulado' : 'gemini');
      setTope(String(ajustes.topeCop));
      setTasa(String(ajustes.tasaCop));
      setGasto(g);
      setFinal(clave ? clave.slice(-4) : null);
    })().catch(() => vigente && setFallo(true));
    return () => {
      vigente = false;
    };
  }, [lecturas]);

  const guardar = (accion: () => Promise<unknown>) => {
    setPrueba(null);
    accion().then(
      () => {
        setFallo(false);
        releer();
      },
      () => setFallo(true),
    );
  };

  const elegir = (nuevo: IdProveedor) =>
    guardar(async () => guardarAjuste(await abrirDb(), 'ia_proveedor', nuevo));

  const guardarLaClave = () => {
    if (!escrita.trim()) return;
    guardar(() => guardarClave('gemini', escrita));
    setEscrita('');
  };

  const guardarNumero = (llave: string, valor: string) => {
    const n = Number(valor.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(n) || n < 0) return releer();
    guardar(async () => guardarAjuste(await abrirDb(), llave, String(n)));
  };

  const probarConexion = () => {
    setPrueba({ estado: 'probando' });
    pedirIA(probar, undefined)
      .then(() => setPrueba({ estado: 'listo', texto: '¡Funciona! La IA respondió.', bien: true }))
      .catch((e: unknown) =>
        setPrueba({
          estado: 'listo',
          texto: e instanceof ErrorIA ? e.message : MENSAJES.red,
          bien: false,
        }),
      )
      .finally(releer);
  };

  const boton = (etiqueta: string, alTocar: () => void, principal = false) => (
    <Pressable
      accessibilityRole="button"
      onPress={alTocar}
      style={({ pressed }) => [
        styles.boton,
        principal
          ? { backgroundColor: c.acento, borderColor: c.acento }
          : { backgroundColor: c.superficie, borderColor: c.borde },
        pressed && styles.presionado,
      ]}>
      <Text style={[texto.boton, { color: principal ? c.sobreAcento : c.acento }]}>{etiqueta}</Text>
    </Pressable>
  );

  const entrada = (props: {
    etiqueta: string;
    valor: string;
    onCambio: (t: string) => void;
    onListo: () => void;
    numerica?: boolean;
    secreta?: boolean;
    pista?: string;
  }) => (
    <TextInput
      accessibilityLabel={props.etiqueta}
      value={props.valor}
      onChangeText={props.onCambio}
      onEndEditing={props.onListo}
      onSubmitEditing={props.onListo}
      placeholder={props.pista}
      placeholderTextColor={c.textoSuave}
      keyboardType={props.numerica ? 'number-pad' : 'default'}
      secureTextEntry={props.secreta}
      autoCapitalize="none"
      autoCorrect={false}
      style={[
        texto.cuerpo,
        styles.entrada,
        { color: c.texto, backgroundColor: c.superficie, borderColor: c.borde },
      ]}
    />
  );

  if (!id) {
    return fallo ? (
      <Text style={[texto.cuerpo, { color: c.texto }]}>No pudimos leer los ajustes de la IA.</Text>
    ) : (
      <ActivityIndicator color={c.acento} />
    );
  }

  const proveedor = PROVEEDORES[id];
  return (
    <View style={styles.seccion}>
      <Text accessibilityRole="header" style={[texto.encabezado, { color: c.texto }]}>
        Inteligencia artificial
      </Text>
      <Text style={[texto.cuerpo, { color: c.textoSuave }]}>
        Opcional: sin IA la app funciona completa. Con IA, Buscar te explica cada significado según
        el contexto y al agregar una palabra la app la traduce sola.
      </Text>

      <View style={styles.fila}>
        {(Object.keys(PROVEEDORES) as IdProveedor[]).map((p) => (
          <Chip
            key={p}
            etiqueta={PROVEEDORES[p].nombre}
            activo={p === id}
            onPress={() => elegir(p)}
          />
        ))}
      </View>

      {proveedor.necesitaClave ? (
        final ? (
          <View style={styles.fila}>
            <Text style={[texto.cuerpo, styles.flex, { color: c.texto }]}>
              {`Clave guardada, termina en ${final}.`}
            </Text>
            {boton('Borrar', () => guardar(() => borrarClave('gemini')))}
          </View>
        ) : (
          <>
            {entrada({
              etiqueta: 'Clave de Gemini',
              valor: escrita,
              onCambio: setEscrita,
              onListo: guardarLaClave,
              secreta: true,
              pista: 'Pega aquí tu clave de Google AI Studio',
            })}
            <Text style={[texto.nota, { color: c.textoSuave }]}>
              Se crea gratis en Google AI Studio, en Get API key. Queda cifrada en tu celular y no
              se manda a ninguna otra parte.
            </Text>
            <View style={styles.fila}>
              {boton('Guardar clave', guardarLaClave, true)}
              {boton('Abrir AI Studio', () => {
                Linking.openURL('https://aistudio.google.com/apikey').catch(() => {});
              })}
            </View>
          </>
        )
      ) : null}

      {boton('Probar conexión', probarConexion)}
      {prueba?.estado === 'probando' ? <ActivityIndicator color={c.acento} /> : null}
      {prueba?.estado === 'listo' ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[texto.cuerpoFuerte, { color: prueba.bien ? c.facil : c.otraVez }]}>
          {prueba.texto}
        </Text>
      ) : null}

      {gasto ? (
        <Text style={[texto.cuerpo, { color: c.texto }]}>
          {esGratis(proveedor.precio)
            ? `Este mes: ${gasto.llamadas} ${gasto.llamadas === 1 ? 'consulta' : 'consultas'}, ${formatoCop(gasto.cop)} COP. ${proveedor.nombre} no cobra.`
            : `Este mes: ${formatoCop(gasto.cop)} de ${formatoCop(Number(tope))} COP.`}
        </Text>
      ) : null}

      <Text style={[texto.etiqueta, { color: c.textoSuave }]}>
        Tope de gasto al mes (pesos). Al 80 % te aviso; al 100 % la IA de pago se detiene.
      </Text>
      {entrada({
        etiqueta: 'Tope de gasto al mes en pesos',
        valor: tope,
        onCambio: setTope,
        onListo: () => guardarNumero('ia_tope_cop', tope),
        numerica: true,
      })}
      <Text style={[texto.etiqueta, { color: c.textoSuave }]}>Pesos por dólar</Text>
      {entrada({
        etiqueta: 'Pesos colombianos por dólar',
        valor: tasa,
        onCambio: setTasa,
        onListo: () => guardarNumero('ia_tasa_cop', tasa),
        numerica: true,
      })}
      {fallo ? (
        <Text style={[texto.nota, { color: c.otraVez }]}>No se pudo guardar el cambio.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { gap: espacio[3] },
  fila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espacio[2] },
  flex: { flex: 1, minWidth: 160 },
  entrada: {
    minHeight: tamanos.toque,
    borderRadius: radios.boton,
    borderWidth: 1,
    paddingHorizontal: espacio[4],
  },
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
