import * as Speech from 'expo-speech';

import { guardarAjuste, leerAjuste } from '@/data/database';
import { abrirDb } from '@/data/db';

import { ordenarVoces, type Voz } from './voces';

// Ritmo normal y lento (1 = como habla la voz por defecto).
const RITMO = { normal: 1, lento: 0.7 };

// La voz elegida; undefined = todavía no se sabe cuál es.
let elegida: string | undefined;

export async function vocesEnIngles(): Promise<Voz[]> {
  return ordenarVoces(await Speech.getAvailableVoicesAsync());
}

// La que el usuario escogió en Ajustes o, si no ha escogido, la mejor del celular.
export async function vozActual(): Promise<string | null> {
  if (elegida === undefined) {
    const guardada = await leerAjuste(await abrirDb(), 'voz');
    // Al arrancar, el motor de voz de Android puede no tener la lista lista: se reintenta la próxima vez.
    elegida = guardada ?? (await vocesEnIngles())[0]?.identifier;
  }
  return elegida ?? null;
}

export async function elegirVoz(id: string): Promise<void> {
  elegida = id;
  await guardarAjuste(await abrirDb(), 'voz', id);
}

export async function hablar(texto: string, lento = false): Promise<void> {
  const voz = await vozActual().catch(() => null);
  await Speech.stop();
  Speech.speak(texto, {
    // 'en' y no 'en-US': en Android expo-speech solo acepta el idioma sin país;
    // con 'en-US' falla por dentro y usa el idioma del celular (una voz en español).
    language: 'en',
    rate: lento ? RITMO.lento : RITMO.normal,
    ...(voz ? { voice: voz } : {}),
  });
}

export function callar(): void {
  void Speech.stop();
}
