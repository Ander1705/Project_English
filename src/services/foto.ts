import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

// Con 1600 px de ancho la letra se sigue leyendo bien y la foto pesa unas 10 veces menos:
// sube más rápido y gasta menos tokens.
const ANCHO_MAXIMO = 1600;

export type Foto = { base64: string; uri: string };

// Toma una foto con la cámara o la elige de la galería, y la deja lista para mandarla a la IA.
// null: la cancelé. 'sin-permiso': no dejé usar la cámara.
export async function conseguirFoto(
  origen: 'camara' | 'galeria',
): Promise<Foto | null | 'sin-permiso'> {
  if (origen === 'camara') {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return 'sin-permiso';
  }
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const r =
    origen === 'camara'
      ? await ImagePicker.launchCameraAsync(opciones)
      : await ImagePicker.launchImageLibraryAsync(opciones);
  const original = r.canceled ? null : r.assets[0];
  if (!original) return null;
  let imagen = ImageManipulator.manipulate(original.uri);
  if (original.width > ANCHO_MAXIMO) imagen = imagen.resize({ width: ANCHO_MAXIMO });
  const lista = await (
    await imagen.renderAsync()
  ).saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.7,
    base64: true,
  });
  return lista.base64 ? { base64: lista.base64, uri: lista.uri } : null;
}
