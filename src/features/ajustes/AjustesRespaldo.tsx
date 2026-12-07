import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';

import { preferencias } from '@/data/ajustes';
import { abrirDb } from '@/data/db';
import { cargarRespaldo, exportar, leerRespaldo, type Respaldo } from '@/data/respaldo';
import { diaBogota, fechaLarga } from '@/domain/tiempo';
import { abrirArchivo, compartirArchivo } from '@/services/archivos';
import { Boton } from '@/ui/Boton';
import { aplicarMovimiento } from '@/ui/movimiento';
import { aplicarTema, useTema } from '@/ui/tema';
import { espacio, texto } from '@/ui/tokens';

type Aviso = { bien: boolean; texto: string };

const palabras = (n: number) => `${n} ${n === 1 ? 'palabra' : 'palabras'}`;

// Ajustes › Respaldo: todo en un archivo para no perderlo si cambio o pierdo el celular.
// alCargar: las demás secciones de Ajustes vuelven a leer lo que trajo el respaldo.
export function AjustesRespaldo({ alCargar }: { alCargar: () => void }) {
  const { c } = useTema();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const exportarTodo = async () => {
    setOcupado(true);
    setAviso(null);
    try {
      const respaldo = await exportar(await abrirDb(), Date.now());
      await compartirArchivo(
        `eco-respaldo-${diaBogota(respaldo.creado)}.json`,
        JSON.stringify(respaldo),
      );
      setAviso({
        bien: true,
        texto: `Respaldo con ${palabras(respaldo.tablas.notes?.length ?? 0)}. Si no lo guardaste, vuelve a exportarlo.`,
      });
    } catch {
      setAviso({ bien: false, texto: 'No se pudo armar el respaldo. Intenta otra vez.' });
    } finally {
      setOcupado(false);
    }
  };

  const aplicar = async (respaldo: Respaldo, cuantas: number) => {
    setOcupado(true);
    try {
      const db = await abrirDb();
      await cargarRespaldo(db, respaldo);
      const p = await preferencias(db);
      aplicarTema(p.tema);
      aplicarMovimiento(p.movimiento);
      alCargar();
      setAviso({ bien: true, texto: `Listo: cargaste ${palabras(cuantas)} con su historial.` });
    } catch {
      setAviso({
        bien: false,
        texto: 'No se pudo cargar el respaldo. Tus datos quedaron como estaban.',
      });
    } finally {
      setOcupado(false);
    }
  };

  const cargar = async () => {
    setAviso(null);
    let contenido: string | null;
    try {
      contenido = await abrirArchivo();
    } catch {
      setAviso({ bien: false, texto: 'No se pudo abrir ese archivo.' });
      return;
    }
    if (contenido === null) return;
    const leido = leerRespaldo(contenido);
    if (!leido.ok) {
      setAviso({ bien: false, texto: leido.motivo });
      return;
    }
    const dia = diaBogota(leido.respaldo.creado);
    Alert.alert(
      '¿Cargar este respaldo?',
      `Es del ${fechaLarga(dia)} de ${dia.slice(0, 4)} y tiene ${palabras(leido.palabras)}. ` +
        'Todo lo que tienes ahora en Eco se reemplaza por lo del respaldo.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cargar',
          style: 'destructive',
          onPress: () => void aplicar(leido.respaldo, leido.palabras),
        },
      ],
    );
  };

  return (
    <>
      <Text accessibilityRole="header" style={[texto.encabezado, { color: c.texto }]}>
        Respaldo
      </Text>
      <Text style={[texto.cuerpo, { color: c.textoSuave }]}>
        Guarda en un archivo tus palabras, repasos, errores y ajustes, por si cambias de celular. La
        clave de la IA no va en el archivo.
      </Text>
      <View style={styles.botones}>
        <Boton
          etiqueta="Exportar respaldo"
          onPress={() => void exportarTodo()}
          desactivado={ocupado}
        />
        <Boton etiqueta="Cargar un respaldo" onPress={() => void cargar()} desactivado={ocupado} />
      </View>
      {ocupado ? <ActivityIndicator color={c.acento} /> : null}
      {aviso ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[texto.nota, { color: aviso.bien ? c.textoSuave : c.otraVez }]}>
          {aviso.texto}
        </Text>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  botones: { gap: espacio[3] },
});
