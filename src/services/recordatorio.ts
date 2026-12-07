import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { proximosAvisos } from '@/domain/recordatorio';

const CANAL = 'recordatorio';
// Lo último que se programó, para no rehacerlo cada vez que se vuelve a Inicio.
let programado: string | null = null;

export async function permitirAvisos(): Promise<boolean> {
  if ((await Notifications.getPermissionsAsync()).granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function tienePermiso(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

// Deja programados los avisos de los próximos días; hora "" = apagado, los borra.
export async function programarRecordatorio(
  hora: string,
  hoyEstudiado: boolean,
  ahora = Date.now(),
): Promise<void> {
  const avisos = hora ? proximosAvisos(hora, ahora, hoyEstudiado) : [];
  const firma = `${hora}|${avisos[0] ?? ''}`;
  if (firma === programado) return;
  programado = firma;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (avisos.length === 0) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CANAL, {
        name: 'Recordatorio diario',
        importance: AndroidImportance.DEFAULT,
      });
    }
    for (const fecha of avisos) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Tu inglés de hoy',
          body: 'Unos minutos y tus palabras no se olvidan.',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: fecha,
          channelId: CANAL,
        },
      });
    }
  } catch (error) {
    // Que la próxima visita a Inicio lo intente otra vez.
    programado = null;
    throw error;
  }
}
