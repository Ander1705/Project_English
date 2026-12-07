import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// Guarda el texto en un archivo y abre "Compartir" para mandarlo a Drive, al correo o a WhatsApp.
export async function compartirArchivo(nombre: string, texto: string): Promise<void> {
  const archivo = new File(Paths.cache, nombre);
  archivo.create({ overwrite: true });
  await archivo.write(texto);
  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Guardar el respaldo',
  });
}

// El texto del archivo que elija en el celular; null si cancelo.
export async function abrirArchivo(): Promise<string | null> {
  const elegido = await File.pickFileAsync();
  return elegido.canceled ? null : elegido.result.text();
}
