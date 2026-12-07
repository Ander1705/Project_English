@echo off
rem Compilador de JavaScript para el APK en Windows (lo conecta plugins/hermesc-windows.js).
rem Primero prueba el hermesc de verdad. Si Windows lo bloquea ("Control inteligente de aplicaciones":
rem hermesc.exe no esta firmado), copia el JavaScript sin compilar a la salida (-out) y Hermes lo
rem compila en el celular al abrir la app: funciona igual, solo arranca un poco mas lento.
"%~dp0..\node_modules\hermes-compiler\hermesc\win64-bin\hermesc.exe" %* && exit /b 0
echo hermesc no se pudo usar: el JavaScript va sin compilar.
node -e "const a=process.argv.slice(1),i=a.indexOf('-out');require('fs').copyFileSync(a[i+2],a[i+1])" -- %*
