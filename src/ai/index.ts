import * as Network from 'expo-network';

import { abrirDb } from '@/data/db';
import { ajustesIA } from '@/data/ia';
import { leerClave } from '@/services/claves';

import { claude } from './claude';
import { gemini } from './gemini';
import { pedir } from './pedir';
import { simulado } from './simulado';
import type { AIProvider, FuncionIA, IdProveedor, Pedido } from './tipos';

export { ErrorIA, MENSAJES } from './tipos';

export const PROVEEDORES: Record<IdProveedor, AIProvider> = { gemini, claude, simulado };

export async function proveedorActual(): Promise<AIProvider> {
  const { proveedor } = await ajustesIA(await abrirDb());
  return PROVEEDORES[proveedor as IdProveedor] ?? gemini;
}

export async function hayInternet(): Promise<boolean> {
  const estado = await Network.getNetworkStateAsync();
  return estado.isInternetReachable ?? estado.isConnected ?? false;
}

// Lo que usan las pantallas: arma el contexto real (base, clave cifrada, internet, hora) y pide.
export async function pedirIA<E, S>(
  funcion: FuncionIA<E, S>,
  entrada: E,
  imagen?: Pedido['imagen'],
): Promise<S> {
  const db = await abrirDb();
  const proveedor = await proveedorActual();
  const [clave, enLinea] = await Promise.all([
    proveedor.necesitaClave ? leerClave(proveedor.id) : null,
    hayInternet(),
  ]);
  return pedir({ db, proveedor, clave, enLinea, ahora: Date.now() }, funcion, entrada, imagen);
}
