// En Windows, el APK compila el JavaScript con plugins/hermesc.cmd en vez de llamar a hermesc.exe
// directo: si Windows lo bloquea, el .cmd deja el JavaScript sin compilar y el APK sale igual.
// Sin "-output-source-map": la copia sin compilar no produce ese mapa (solo sirve para leer errores
// de un servicio de reportes, y Eco no tiene).
const { withAppBuildGradle } = require('expo/config-plugins');

const COMENTARIO = /^(\s*)\/\/ hermesFlags = .*$/m;

module.exports = (config) =>
  process.platform !== 'win32'
    ? config
    : withAppBuildGradle(config, (c) => {
        // Un segundo prebuild (sin --clean) encuentra el archivo ya cambiado.
        if (c.modResults.contents.includes('extraPackagerArgs = ["--minify"')) return c;
        if (!COMENTARIO.test(c.modResults.contents)) {
          throw new Error(
            'hermesc-windows: la plantilla de build.gradle cambió; revisa el plugin.',
          );
        }
        c.modResults.contents = c.modResults.contents.replace(
          COMENTARIO,
          '$1hermesCommand = new File(rootDir, "../plugins/hermesc.cmd").getCanonicalPath()\n' +
            '$1hermesFlags = ["-O"]\n' +
            // Con Hermes, React Native deja el JavaScript sin minificar porque hermesc lo optimiza.
            // Si hermesc no corre, ese JavaScript va tal cual: minificado pesa menos de la mitad.
            // El último --minify gana sobre el "--minify false" que pone React Native antes.
            '$1extraPackagerArgs = ["--minify", "true"]',
        );
        return c;
      });
