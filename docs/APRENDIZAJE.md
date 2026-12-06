# Lo que aprendí construyendo Eco

Explicado simple, fase por fase.

## Fase 0 — Preparación

### Expo Go o build propia

```
Tu PC (servidor Metro)  ──Wi-Fi──►  Expo Go en el celular
   guarda un archivo                 la app se recarga sola
```

- **Expo Go** es una app ya instalada que trae muchos módulos nativos (base de datos, voz, vibración, animaciones). Tu código JavaScript viaja por Wi-Fi y Expo Go lo ejecuta. Ventaja: nada de cables ni de compilar.
- **Build propia (development build)** es tu propia versión de Expo Go, necesaria solo si usas un módulo nativo que Expo Go no trae. Eco no lo necesita en la versión 1.
- El **APK final** sí es una app independiente con su ícono, y es donde se mide la fluidez real.

### Los archivos de configuración

| Archivo | Para qué sirve |
|---|---|
| `package.json` | Lista de librerías y comandos (`npm test`, `npm run lint`…) |
| `app.json` | Nombre, ícono y paquete de Android (`com.ander1705.eco`, que no se puede cambiar después) |
| `tsconfig.json` | Reglas de TypeScript. `strict` obliga a declarar bien los tipos; `noUncheckedIndexedAccess` avisa que `lista[3]` puede no existir (`undefined`) y obliga a revisarlo |
| `eslint.config.js` | Detecta errores comunes y malas prácticas |
| `.prettierrc` | Formato automático (comillas, sangría) para que todo el código se vea igual |
| `jest.global-setup.js` | Fija la zona horaria de las pruebas en Bogotá para que den igual en cualquier computador |
| `.gitattributes` | Fuerza finales de línea iguales en Windows y Linux |

### Git y ramas

- `main` es la versión que funciona. Cada tarea se hace en su propia rama (`feat/fichas`, `fix/racha`) y se une a `main` solo cuando pasó las revisiones y las pruebas.
- Un **commit** es una foto del proyecto con un mensaje corto que dice qué cambió.

### Tokens de diseño

Un **token** es un valor de diseño con nombre: en vez de escribir `#2B59C3` en cada pantalla, se escribe `c.acento`. Si mañana cambia el azul, se cambia en un solo lugar (`src/ui/tokens.ts`).

```
tokens.ts  ──►  useTema()  ──►  cada pantalla
(colores claro/oscuro)   (elige según el celular)   (usa c.fondo, c.texto…)
```

- **Modo claro y oscuro:** `useTema()` mira el tema del celular y entrega la paleta correcta.
- **Resorte (spring):** en vez de decir "la animación dura 300 ms", se describe un resorte: cuánto dura y cuánto rebota (`dampingRatio`: 1 = nada, 0.68 = un rebote suave). Así el volteo de la ficha se siente físico.
- **Prueba de contraste:** una prueba automática calcula si cada texto se lee bien sobre su fondo (mínimo 4.5 a 1, la norma WCAG). Si alguien cambia un color y queda ilegible, la prueba falla.

### Glosario

- **SDK de Expo:** el paquete de versiones de Expo que se prueban juntas (usamos el 58).
- **Metro:** el programa que empaqueta tu código y lo manda al celular.
- **Repaso espaciado:** repasar cada palabra justo antes de olvidarla. Eco usa el algoritmo **FSRS**.

## Fase 1 — El corazón

### Cuándo vuelve una palabra (FSRS)

Cada ficha guarda tres cosas: su **estabilidad** (cuántos días aguanta en tu memoria), su **dificultad** y la **fecha** en que toca verla otra vez. Cuando respondes, una función calcula el estado nuevo:

```
estado de la ficha + tu respuesta + la hora  ──►  programarRevision()  ──►  estado nuevo
```

Ejemplo real de las pruebas: una palabra nueva que calificas **Bien** vuelve a los 10 minutos; si otra vez es **Bien**, vuelve en unos días; cada acierto la aleja más. Si dices **Otra vez**, cuenta un olvido y vuelve pronto.

Es una **función pura**: con los mismos datos da siempre el mismo resultado y no toca la pantalla ni la base. Por eso se prueba en el computador, sin celular. El algoritmo viene de la librería `ts-fsrs`; nuestro código solo la envuelve.

### La sesión del día

```
fichas que tocan hoy ──► 1. repasos (primero las que estás más cerca de olvidar)
                          2. palabras nuevas (las de clase antes que las del mazo)
```

- Máximo 60 repasos al día (unos 10 minutos). Si un día no estudias, al siguiente no hay una montaña: lo que no cabe espera.
- Si quedaron repasos atrasados, ese día entran la mitad de palabras nuevas.
- Nunca salen las dos fichas de la misma palabra el mismo día.

### La escalera de cada palabra

Reconocer → Recordar → Escribir → Completar frase → Crear oración.

- **Sube** con 2 respuestas buenas seguidas en **días distintos** (así no se sube por suerte en una tarde).
- **Baja** un escalón con "Otra vez".
- "Difícil" la deja igual.

### La base de datos

```
notes (la palabra) ──► cards (sus 2 fichas: EN→ES y ES→EN) ──► review_logs (cada respuesta)
   └──► note_tags ──► tags (el tema: Saludos, Comida…)
```

- **Migración:** un cambio a la estructura de la base. SQLite guarda un número (`user_version`) con cuántos cambios ya se aplicaron; al abrir la app se aplican solo los que falten.
- **Transacción:** varios cambios que se guardan **juntos o nada**. Al responder una ficha se guardan su estado nuevo y la línea del historial; si algo falla, no queda una a medias.
- **Llave foránea:** si borras una palabra, SQLite borra solas sus fichas y su historial.
- **Pruebas con sql.js:** la misma base SQLite, pero en la memoria del computador. Así se prueba sin celular.
- **El mazo A1:** 400 palabras y frases en 23 temas. Cada una tiene una id fija (`a1-kitchen`), así una actualización del mazo no duplica nada ni pisa lo que hayas editado.

### La ficha animada

Una app de React Native tiene dos "hilos" (dos trabajadores):

```
hilo de React  : arma las pantallas, lee la base, guarda respuestas
hilo de la UI  : dibuja cada cuadro (60 por segundo) ── aquí viven los gestos y la ficha
```

Si la animación dependiera del hilo de React, se trabaría cada vez que la app hace otra cosa. Por eso el dedo, el volteo y la pila se calculan con **worklets** (funciones que corren en el hilo de la UI) y **valores compartidos** (números que los dos hilos pueden leer).

- **Volteo de papel:** la ficha gira de 0 a 180 grados con perspectiva. A mitad de camino crece un poco y sube (se "levanta de la mesa"), y la cara que se aleja de la luz se oscurece. El resorte tiene un rebotecito al aterrizar.
- **La pila:** cada ficha sabe su posición, y su nivel es `posición − ficha actual`. Al pasar una ficha solo cambia "ficha actual", en el mismo cuadro, y por eso nada salta.

### Trabajar en paralelo

Con `git worktree` el mismo repositorio tiene **dos carpetas**, cada una en su rama. La ficha se hizo en una mientras la base de datos se hacía en la otra, sin pisarse. Después cada rama se revisa y se une a `main`.

### Glosario de la Fase 1

- **Función pura:** misma entrada, misma salida; no toca nada de afuera.
- **Worklet:** función que corre en el hilo de la UI.
- **Valor compartido (shared value):** número que leen el hilo de React y el de la UI.
- **Migración, transacción, llave foránea:** ver "La base de datos".
