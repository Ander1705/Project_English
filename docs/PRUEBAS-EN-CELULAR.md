# Pruebas en el celular

Cómo instalar Eco en el celular como una app de verdad (sin Expo Go), cómo actualizarla y qué revisar.

## Instalar el APK (por Wi-Fi, sin cable)

1. El computador y el celular tienen que estar en la misma red Wi-Fi.
2. En el computador se sirve el archivo (ver "Compilar el APK" abajo) y aparece una dirección como
   `http://192.168.1.50:8080/Eco.apk`.
3. En el celular, abre esa dirección en Chrome. Se descarga `Eco.apk`.
4. Toca el archivo descargado. La primera vez Android pregunta si Chrome puede "instalar apps
   desconocidas": activa el permiso solo para Chrome y vuelve atrás.
5. Play Protect puede decir que la app no es conocida. Es normal, porque no viene de Google Play:
   toca "Más detalles" → "Instalar de todas formas".
6. Eco queda en el cajón de apps con su propio ícono, junto a Expo Go (son apps distintas: los datos
   de una no se ven en la otra).

## Actualizar sin perder nada

- Una versión nueva se instala **encima** de la anterior: mismo paso 3 y 4. Tus palabras, repasos y
  ajustes se quedan.
- **Nunca desinstales Eco sin exportar antes** (Ajustes › Respaldo › Exportar). Al desinstalar,
  Android borra la base de datos.
- Si Android dice "la app no se instaló porque el paquete entra en conflicto", la firma cambió (pasa
  si cambia la clave con la que se firma). Exporta el respaldo, desinstala, instala y vuelve a importar.
- La clave de la IA está guardada cifrada en el celular y no va en el respaldo: después de reinstalar
  hay que pegarla otra vez en Ajustes.

## Compilar el APK

Se compila en el computador, sin servicios en la nube. Hace falta Java 17 y el SDK de Android.

```powershell
npx expo prebuild --platform android --no-install
cd android
.\gradlew.bat assembleRelease "-PreactNativeArchitectures=arm64-v8a" "-Pandroid.enableShrinkResourcesInReleaseBuilds=true"
```

- El APK queda en `android/app/build/outputs/apk/release/app-release.apk`.
- En PowerShell, los `-P...` van **entre comillas**: sin ellas, PowerShell corta el texto en el punto
  y Gradle falla con un error raro (`No such property: libraryVariants`).
- `arm64-v8a` es el procesador de casi todos los celulares de los últimos años. Un APK para un solo
  tipo de procesador pesa mucho menos que uno para los cuatro. Para un celular muy viejo de 32 bits,
  cambia por `armeabi-v7a`.
- R8 (reduce y ofusca el código Java/Kotlin) viene activado; `enableShrinkResources` quita imágenes y
  recursos que nadie usa.
- Hermes (el motor de JavaScript rápido) y la Nueva Arquitectura vienen activados.
- En este computador, Windows ("Control inteligente de aplicaciones") bloquea `hermesc.exe`, el
  programa que convierte el JavaScript en bytecode (código ya traducido, que arranca más rápido),
  porque no está firmado. `plugins/hermesc-windows.js` hace que la compilación pruebe primero el
  hermesc de verdad y, si Windows lo bloquea, meta el JavaScript sin convertir: Hermes lo convierte
  en el celular al abrir la app. Funciona igual; solo arranca un poco más lento. Esa protección no
  se apaga: Windows no deja volver a encenderla sin reinstalar.
- La carpeta `android/` se genera: no se edita a mano ni se sube al repositorio. Todo lo que cambia
  (ícono, colores, permisos) se cambia en `app.json`.
- Antes de cada versión nueva, sube `android.versionCode` en `app.json` (1, 2, 3...).

Para pasarlo al celular por Wi-Fi, desde la carpeta del APK:

```powershell
node -e "const h=require('http'),f=require('fs');h.createServer((q,r)=>{r.setHeader('Content-Type','application/vnd.android.package-archive');f.createReadStream('app-release.apk').pipe(r)}).listen(8080)"
```

Y en el celular se abre `http://<IP del computador>:8080/Eco.apk` (la IP sale con `ipconfig`,
"Dirección IPv4" del Wi-Fi). Cierra el servidor con Ctrl+C al terminar.

## Qué revisar en cada versión

- [ ] Abre sin pantalla en blanco, con la ficha de Eco al cargar (claro y oscuro).
- [ ] Inicio: la sesión de hoy llena la pantalla y dice cuántos repasos y palabras nuevas tocan.
- [ ] Sesión completa: voltear, escribir, completar la frase, calificar, resumen y racha.
- [ ] Solo fichas: volteo 3D, deslizar y soltar a mitad de camino, la pila detrás.
- [ ] Audio 🔊 normal y lento **sin internet** (modo avión).
- [ ] Cuaderno: agregar, editar, borrar y buscar; Traducir con IA.
- [ ] IA: Buscar, corregir mi oración, frases para completar, foto del cuaderno.
- [ ] Recordatorio: llega a la hora elegida con la app cerrada.
- [ ] Respaldo: exportar y volver a importar.
- [ ] Letra más grande del sistema y "Quitar animaciones" activado: nada se corta y no hay movimiento
      de más.

## Probar como un celular de gama media-baja

No hace falta otro celular para tener una idea:

- Activa el **ahorro de batería**: baja la velocidad del procesador.
- En **Opciones de desarrollador** (se activan tocando 7 veces "Número de compilación" en Ajustes ›
  Acerca del teléfono): "Perfil de renderización HWUI" → "En pantalla como barras". Las barras que
  pasan la línea verde son cuadros que tardaron más de lo debido (más de 16 ms).
- Prueba lo que más se mueve: voltear y deslizar fichas, entrar y salir de la sesión, la lista del
  cuaderno con muchas palabras.

Expo Go no sirve para medir rendimiento: corre en modo de desarrollo, que es mucho más lento que el
APK.
