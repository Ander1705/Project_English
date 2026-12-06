import * as SecureStore from 'expo-secure-store';

import type { IdProveedor } from '@/ai/tipos';

// La clave de la IA se guarda cifrada en el celular (el llavero de Android), nunca en la base
// de datos, en el código ni en el repositorio. Tampoco va en el respaldo JSON.
const nombre = (id: IdProveedor) => `clave_ia_${id}`;

export const leerClave = (id: IdProveedor) => SecureStore.getItemAsync(nombre(id));
export const guardarClave = (id: IdProveedor, clave: string) =>
  SecureStore.setItemAsync(nombre(id), clave.trim());
export const borrarClave = (id: IdProveedor) => SecureStore.deleteItemAsync(nombre(id));
