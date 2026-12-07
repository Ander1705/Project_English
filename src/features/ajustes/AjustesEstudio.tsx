import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import {
  guardarPreferencia,
  NUEVAS_MAXIMO,
  preferencias,
  type DireccionFichas,
  type Movimiento,
  type Preferencias,
  type Tema,
} from '@/data/ajustes';
import { abrirDb } from '@/data/db';
import { aHora, formatoHora, HORA_RECORDATORIO, partesDeHora } from '@/domain/recordatorio';
import { permitirAvisos, tienePermiso } from '@/services/recordatorio';
import { Boton } from '@/ui/Boton';
import { Chip } from '@/ui/Chip';
import { aplicarMovimiento } from '@/ui/movimiento';
import { aplicarTema, useTema } from '@/ui/tema';
import { escalaPresion, espacio, radios, tamanos, texto } from '@/ui/tokens';

const DIRECCIONES: [DireccionFichas, string][] = [
  ['enEs', 'Inglés → Español'],
  ['esEn', 'Español → Inglés'],
  ['mezclado', 'Mezclado'],
];
const TEMAS: [Tema, string][] = [
  ['sistema', 'Como el celular'],
  ['claro', 'Claro'],
  ['oscuro', 'Oscuro'],
];
const MOVIMIENTOS: [Movimiento, string][] = [
  ['sistema', 'Como el celular'],
  ['reducido', 'Reducido'],
];

// Ajustes › Estudio y Apariencia: cuántas palabras nuevas, cómo empieza Solo fichas, recordatorio,
// tema y movimiento.
export function AjustesEstudio() {
  const { c } = useTema();
  const [p, setP] = useState<Preferencias | null>(null);
  const [fallo, setFallo] = useState(false);
  // El permiso se puede quitar desde los ajustes del celular: se revisa al entrar.
  const [sinPermiso, setSinPermiso] = useState(false);

  useEffect(() => {
    let vigente = true;
    abrirDb()
      .then(preferencias)
      .then((leidas) => {
        if (!vigente) return;
        setP(leidas);
        if (leidas.recordatorio) {
          tienePermiso().then(
            (ok) => vigente && setSinPermiso(!ok),
            () => {},
          );
        }
      })
      .catch(() => vigente && setFallo(true));
    return () => {
      vigente = false;
    };
  }, []);

  if (!p) {
    return fallo ? (
      <Text style={[texto.nota, { color: c.otraVez }]}>No se pudieron leer tus ajustes.</Text>
    ) : null;
  }

  // Se ve al instante; se guarda detrás.
  const cambiar = <K extends keyof Preferencias>(clave: K, valor: Preferencias[K]) => {
    setP({ ...p, [clave]: valor });
    if (clave === 'tema') aplicarTema(valor as Tema);
    if (clave === 'movimiento') aplicarMovimiento(valor as Movimiento);
    abrirDb()
      .then((db) => guardarPreferencia(db, clave, valor))
      .then(
        () => setFallo(false),
        () => setFallo(true),
      );
  };

  // Al encenderlo pide permiso para avisar; Inicio deja programados los avisos al volver.
  const alternarRecordatorio = (encender: boolean) => {
    cambiar('recordatorio', encender ? HORA_RECORDATORIO : '');
    setSinPermiso(false);
    if (encender) {
      permitirAvisos().then(
        (ok) => setSinPermiso(!ok),
        () => setSinPermiso(true),
      );
    }
  };

  // El reloj de Android.
  const elegirHora = () => {
    const [horas, minutos] = partesDeHora(p.recordatorio);
    DateTimePickerAndroid.open({
      value: new Date(2000, 0, 1, horas, minutos),
      mode: 'time',
      onChange: (evento, fecha) => {
        if (evento.type === 'set' && fecha) {
          cambiar('recordatorio', aHora(fecha.getHours(), fecha.getMinutes()));
        }
      },
    });
  };

  const opciones = <T extends string>(
    lista: [T, string][],
    actual: T,
    alElegir: (v: T) => void,
  ) => (
    <View style={styles.chips}>
      {lista.map(([valor, etiqueta]) => (
        <Chip
          key={valor}
          etiqueta={etiqueta}
          activo={valor === actual}
          onPress={() => alElegir(valor)}
        />
      ))}
    </View>
  );

  const paso = (cuanto: 1 | -1) => {
    const limite = cuanto < 0 ? p.nuevasPorDia <= 0 : p.nuevasPorDia >= NUEVAS_MAXIMO;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={cuanto < 0 ? 'Una palabra nueva menos' : 'Una palabra nueva más'}
        accessibilityState={{ disabled: limite }}
        disabled={limite}
        onPress={() => cambiar('nuevasPorDia', p.nuevasPorDia + cuanto)}
        style={({ pressed }) => [
          styles.paso,
          { backgroundColor: c.superficie, borderColor: c.borde, opacity: limite ? 0.4 : 1 },
          pressed && styles.presionado,
        ]}>
        <SymbolView
          name={
            cuanto < 0
              ? { ios: 'minus', android: 'remove', web: 'remove' }
              : { ios: 'plus', android: 'add', web: 'add' }
          }
          tintColor={c.acento}
          size={22}
        />
      </Pressable>
    );
  };

  return (
    <>
      <Text accessibilityRole="header" style={[texto.encabezado, { color: c.texto }]}>
        Estudio
      </Text>
      <View style={styles.fila}>
        <View style={styles.textos}>
          <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Palabras nuevas por día</Text>
          <Text style={[texto.nota, { color: c.textoSuave }]}>
            {p.nuevasPorDia === 0
              ? 'Ninguna: solo repasas lo que ya empezaste.'
              : 'Las que entran en tu sesión de cada día. Los repasos salen siempre.'}
          </Text>
        </View>
        {paso(-1)}
        <Text
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${p.nuevasPorDia} palabras nuevas por día`}
          style={[texto.encabezado, styles.cifra, { color: c.texto }]}>
          {p.nuevasPorDia}
        </Text>
        {paso(1)}
      </View>

      <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Solo fichas empieza en</Text>
      {opciones(DIRECCIONES, p.direccion, (v) => cambiar('direccion', v))}

      <View style={styles.fila}>
        <View style={styles.textos}>
          <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Recordatorio diario</Text>
          <Text style={[texto.nota, { color: c.textoSuave }]}>
            {p.recordatorio
              ? 'Si ese día ya estudiaste, no suena.'
              : 'Un aviso en el celular a la hora que elijas.'}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Recordatorio diario"
          value={p.recordatorio !== ''}
          onValueChange={alternarRecordatorio}
          trackColor={{ false: c.borde, true: c.acento }}
        />
      </View>
      {p.recordatorio ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hora del recordatorio: ${formatoHora(p.recordatorio)}`}
          accessibilityHint="Abre el reloj para cambiarla"
          onPress={elegirHora}
          style={({ pressed }) => [
            styles.hora,
            { backgroundColor: c.superficie, borderColor: c.borde },
            pressed && styles.presionado,
          ]}>
          <SymbolView
            name={{ ios: 'bell', android: 'notifications', web: 'notifications' }}
            tintColor={c.acento}
            size={22}
          />
          <Text style={[texto.cuerpoFuerte, styles.textos, { color: c.texto }]}>
            Todos los días a las {formatoHora(p.recordatorio)}
          </Text>
          <Text style={[texto.boton, { color: c.acento }]}>Cambiar</Text>
        </Pressable>
      ) : null}
      {p.recordatorio && sinPermiso ? (
        <>
          <Text style={[texto.nota, { color: c.otraVez }]}>
            Eco no tiene permiso para mandarte avisos. Actívalo en los ajustes del celular.
          </Text>
          <Boton etiqueta="Abrir ajustes del celular" onPress={() => void Linking.openSettings()} />
        </>
      ) : null}

      <View style={[styles.separador, { backgroundColor: c.separador }]} />
      <Text accessibilityRole="header" style={[texto.encabezado, { color: c.texto }]}>
        Apariencia
      </Text>
      <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Tema</Text>
      {opciones(TEMAS, p.tema, (v) => cambiar('tema', v))}
      <Text style={[texto.cuerpoFuerte, { color: c.texto }]}>Movimiento</Text>
      {opciones(MOVIMIENTOS, p.movimiento, (v) => cambiar('movimiento', v))}
      <Text style={[texto.nota, { color: c.textoSuave }]}>
        Reducido: las fichas se voltean con un fundido suave, sin giros ni rebotes, y las listas
        aparecen sin deslizarse.
      </Text>
      {fallo ? (
        <Text style={[texto.nota, { color: c.otraVez }]}>No se pudo guardar el cambio.</Text>
      ) : null}
      <View style={[styles.separador, { backgroundColor: c.separador }]} />
    </>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  textos: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
  cifra: { minWidth: 32, textAlign: 'center' },
  paso: {
    width: tamanos.toque,
    height: tamanos.toque,
    borderRadius: radios.boton,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hora: {
    minHeight: tamanos.toque,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacio[3],
    paddingHorizontal: espacio[4],
    paddingVertical: espacio[3],
    borderRadius: radios.boton,
    borderWidth: 1,
  },
  separador: { height: StyleSheet.hairlineWidth, marginVertical: espacio[4] },
  presionado: { transform: [{ scale: escalaPresion }] },
});
