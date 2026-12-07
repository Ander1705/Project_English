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

## Fase 2 — Sesión diaria, cuaderno y audio

### La voz

`expo-speech` usa las voces que ya trae el celular, sin internet. Dos cosas que aprendimos a la mala:

- En Android hay que pedir el idioma como `'en'`. Con `'en-US'` el celular no lo entendía y leía el inglés con la voz en español.
- Cada voz tiene una id. Algunas dicen "network": suenan mejor pero necesitan internet. Por eso Ajustes › Voz las marca y deja escoger.

### La sesión: un ejercicio según la etapa

```
etapa de la palabra  ──►  ejercicioDe()  ──►  qué sale en pantalla
  1 Reconocer              voltear la ficha (inglés al frente)
  2 Recordar               voltear la ficha (español al frente)
  3 Escribir               escribir la palabra en inglés
  4 Completar              llenar el hueco de la frase de ejemplo
  5 Crear                  escribir tu propia oración con la palabra
```

- **Revisar lo escrito:** sin importar mayúsculas, tildes ni signos, y "I'm" vale lo mismo que "I am". La respuesta da **bien**, **casi** (un error de dedo) o **mal**, y la app sugiere el botón para calificar.
- **"Casi"** se mide con la **distancia de edición**: cuántas letras hay que cambiar, poner o quitar para pasar de una palabra a otra. "kitchn" está a 1 de "kitchen". Con palabras de 3 letras no hay "casi": "cat" y "car" están a 1, pero son otra palabra.
- **Lo que vuelve en minutos se repite al final.** Si fallas una palabra, FSRS la quiere ver en 1 o 10 minutos. Si eso cae antes de 20 minutos, la ficha se pone al final de la misma sesión.
- **Los repasos vencen por día, no por hora.** Si un repaso toca hoy a las 8 de la noche y estudias a las 7, igual sale. Si no, estudiar siempre a la misma hora correría la ficha un día entero cada vez.

### El cuaderno

- **CRUD:** las cuatro cosas básicas con datos: crear, leer, actualizar y borrar. Agregar una palabra pide solo 2 campos; lo demás está en "Más detalles".
- **Repetidas:** antes de guardar, una consulta busca la misma palabra sin mayúsculas ni signos, y avisa.
- **Lista virtual (FlashList):** con 5.000 palabras no se dibujan las 5.000. Se dibujan las que caben en la pantalla y se reciclan al hacer scroll.

### Temas automáticos (sin IA)

```
"Lavo el carro"  ──►  ¿qué palabras conozco?  ──►  carro está en Transporte  ──►  Transporte
```

- Un **índice** es una tabla que se arma una vez: palabra → temas donde aparece. Buscar en él es instantáneo.
- Cada palabra conocida "vota" por su tema y gana el que más votos tenga. Las expresiones de varias palabras ("wake up") valen doble. Los temas generales (Números, Colores) valen la mitad, porque en "She has two cats" manda "cats".
- La gramática se reconoce con reglas: "am/is/are + -ing" es presente continuo, y "I/you/we/they + verbo" al comienzo es presente simple.

### Buscar

Busca la palabra **entera**: "car" no encuentra "card". Muestra lo que significa (si ya la tienes), las frases que la contienen y los ejemplos donde aparece, con la palabra resaltada.

### Lo que encontró la revisión final

- **Una coma lo cambió todo.** El español puede tener varias respuestas separadas por coma ("bañarse, ducharse"). La misma regla se aplicaba al inglés, así que en "Can you repeat that, please?" bastaba escribir "please". Ahora el inglés se compara entero.
- **Hacer una sola vez el trabajo caro.** Buscar partía las 5.000 frases con cada letra que escribías. Ahora se preparan una vez al abrir la pantalla y cada letra solo compara.
- **Pedir a la base solo lo que se usa.** Para mostrar "12 fichas" se traían todas las palabras sin estudiar. Ahora la consulta trae las primeras, ya ordenadas, con un límite (`LIMIT`).
- **Componentes compartidos.** El chip y el botón 🔊 estaban copiados en cuatro pantallas y ya se veían distintos. Ahora viven en `src/ui/Chip.tsx` y `src/ui/BotonEscuchar.tsx`: un cambio se hace en un solo lugar.
- **Reservar el espacio.** Los botones de calificar aparecían al voltear la ficha, y como todo está centrado, la ficha saltaba hacia arriba. Ahora ocupan su lugar desde el principio, invisibles, y aparecen con un fundido.

### Glosario de la Fase 2

- **CRUD:** crear, leer, actualizar y borrar.
- **Distancia de edición:** cuántos cambios de letra separan dos palabras.
- **Índice:** tabla armada de antemano para buscar rápido.
- **Lista virtual:** lista que solo dibuja lo que se ve.
- **Componente:** una pieza de pantalla reutilizable (un botón, un chip, una ficha).
- **LIMIT:** parte de una consulta SQL que dice cuántas filas traer como máximo.

## Fase 3 — La inteligencia artificial

### Una sola puerta para la IA

Ninguna pantalla habla directo con la IA. Todas pasan por `pedir` (`src/ai/pedir.ts`), que revisa todo en orden:

```
pantalla ──► pedirIA ──► ¿ya la tengo guardada? ── sí ──► respuesta (gratis, sin internet)
                              │ no
                              ▼
                 ¿hay clave? ¿hay internet? ¿queda tope del mes?
                              │ sí
                              ▼
                 proveedor (Google, de pago o simulado)
                              │
                              ▼
                 ¿la respuesta tiene la forma esperada? ── no ──► se pide una vez más
                              │ sí
                              ▼
                 se anota el gasto y se guarda ──► pantalla
```

Así una regla (el tope, la caché, el reintento) se escribe una vez y sirve para el diccionario, traducir, corregir, las frases y la foto.

### Proveedores intercambiables

Cada proveedor es un objeto con la misma forma (`AIProvider`): un nombre, un precio y una función `generar`. Cambiar de proveedor en Ajustes no toca el resto de la app, y agregar otro es un archivo nuevo. El **simulado** responde datos falsos sin internet: sirve para probar pantallas y para las pruebas automáticas.

### La clave secreta

La clave de la IA se guarda **cifrada** en el llavero del celular (`expo-secure-store`). No va en el código, ni en la base de datos, ni en el repositorio, ni en el respaldo. En Ajustes solo se muestran sus 4 últimos caracteres.

### No confiar en lo que responde la IA

La IA a veces responde con otra forma o con un campo de menos. Cada respuesta pasa por un **esquema** (con la librería Zod), que dice qué campos deben venir y de qué tipo. Lo importante (la palabra en inglés y en español) es obligatorio. Lo secundario (el tipo de palabra, un ejemplo) tiene un **valor de reserva**: si viene mal, se usa uno vacío en vez de perder toda la respuesta.

### Medir antes de decidir

La IA tardaba y a veces no respondía. En vez de adivinar, se midió con la clave real:

| Modelo | Tiempo |
|---|---|
| El más nuevo | 2 minutos o más (en el plan gratuito) |
| Uno anterior, pensando normal | 7-9 s |
| El mismo, **pensando poco** | 1-3 s |
| El liviano (respaldo) | 1-2 s |

Quedó el tercero, y si no responde en 15 s, o llegó a su límite, contesta el de respaldo. Lección: una medición vale más que diez suposiciones.

### Caché: no pagar dos veces

Si ya buscaste "about" en el diccionario, la respuesta queda guardada en la tabla `ai_cache`: la segunda vez sale al instante, gratis y sin internet. Las frases para completar **no** se guardan a propósito: la idea es que cambien cada sesión.

### Gasto en pesos y tope del mes

```
tokens usados × precio por millón  ──►  dólares  ──►  × 3.200  ──►  pesos
```

Un **token** es más o menos media palabra. Cada llamada anota sus tokens y su costo en la tabla `ai_usage`. Con un proveedor de pago, al 80 % del tope la app avisa y al 100 % se detiene. El plan gratuito cuenta $0, pero igual queda anotado.

### La foto del cuaderno

- **Achicar antes de enviar:** la foto se reduce a 1.600 px de ancho y se comprime. La letra se sigue leyendo y sube unas 10 veces más rápido.
- **Preguntar lo dudoso:** la IA dice lo que está escrito tal cual, si está segura y otras lecturas posibles. Si escribiste "chiken" o la letra no se lee bien, la app pregunta "¿Quisiste decir chicken?" en vez de guardar una palabra mal leída.

### Lo que encontró la revisión final

- **Vacío no es cero.** Si borrabas el tope en Ajustes, el texto vacío se convertía en 0 y bloqueaba la IA de pago. Lo encontró una prueba al mover esa función a `domain/`, que es donde se puede probar.
- **Un solo botón.** El mismo botón estaba copiado en cuatro pantallas. Ahora es `src/ui/Boton.tsx`, igual que el chip en la Fase 2.
- **Un aviso para cada error.** Si una foto no se podía abrir, no pasaba nada; si fallaba el guardado, decía que era culpa de la IA. Ahora cada caso tiene su mensaje, y reintentar no repite las palabras que ya se guardaron.

### Glosario de la Fase 3

- **API:** la puerta por donde un programa le pide algo a otro (aquí, la app a la IA).
- **Clave de API:** la contraseña que identifica tu cuenta ante el proveedor.
- **JSON:** texto con forma de datos: `{"en": "kitchen", "es": "cocina"}`.
- **Esquema:** la descripción de qué forma deben tener unos datos.
- **Token:** pedacito de texto (más o menos media palabra) con que la IA cuenta y cobra.
- **Caché:** respuestas guardadas para no pedirlas otra vez.
- **Error 429:** "demasiadas peticiones": llegaste al límite del plan gratuito por un rato.
- **Tiempo de espera:** cuánto se espera una respuesta antes de rendirse y probar otra cosa.
- **Base64:** una forma de escribir una imagen como texto para mandarla dentro de un JSON.

## Fase 4 — Progreso, recordatorio, respaldo y pulido

### La racha sale de los repasos

No hizo falta una tabla nueva para la racha. Cada vez que calificas una ficha queda una fila en `review_logs` con la hora. Para saber qué días estudiaste, se agrupan esas filas por día (en hora de Bogotá):

```
review_logs  ──►  agrupar por día  ──►  { 2026-12-05: 23 repasos, 2026-12-06: 31 … }
                                              │
                         ┌────────────────────┼─────────────────────┐
                         ▼                    ▼                     ▼
                       racha          mapa de calor          ¿ya estudié hoy?
```

Una sola fuente de verdad: si algún día cambia cómo se cuenta, cambia en un solo lugar.

### Ajustes que no se rompen

Cada ajuste se guarda como texto en la tabla `settings`. Al leerlo se revisa: si lo guardado no es una opción válida (por ejemplo, un respaldo viejo o un error), se usa el valor de siempre. Así un dato raro nunca deja la app en un estado extraño.

### El recordatorio: 30 avisos sueltos

Un aviso "todos los días a las 7" no se puede saltar el día en que ya estudiaste. Por eso la app programa 30 avisos sueltos, uno por día, y cada vez que vuelves a Inicio los rehace:

```
¿Ya estudiaste hoy?  ── sí ──►  el primero es mañana
        │
        no ──►  ¿ya pasó la hora? ── sí ──► mañana
                         │
                         no ──► hoy
```

Son **notificaciones locales**: las programa el propio celular, sin internet ni servidor.

### El respaldo: todo o nada

Cargar un respaldo borra lo que hay y pone lo del archivo. Si algo falla a mitad de camino, quedarías con la mitad de tus palabras. Por eso todo va dentro de una **transacción**:

```
empezar ──► borrar todo ──► copiar tabla por tabla ──► ¿todo bien?
                                                        ├─ sí ──► confirmar
                                                        └─ no ──► deshacer (queda como estaba)
```

Además, el archivo se revisa antes de tocar nada (que sea de Eco y de una versión que la app entienda), y solo se usan las columnas que existen en la base.

### Pasar de nivel y las opciones falsas

La prueba tiene 20 preguntas con 4 opciones. Si las opciones falsas fueran de cualquier tema, se adivinaría por descarte ("kitchen": ¿cocina, azul, martes o correr?). Por eso salen primero del mismo tema. Y nunca puede ser falsa una opción que también es correcta: "hello" y "hi" significan "hola".

La misma idea se usa ahora en la sesión diaria: eliges el significado entre 4, la ficha se voltea sola y, si fallaste, la app te sugiere "Otra vez" para que la palabra vuelva pronto.

### Sorteo con peso

En Solo fichas el orden ya no es siempre el mismo: se sortea, pero las palabras que dominas tienen menos "boletas". Una palabra nueva tiene 1 boleta; una dominada, ¼. Casi siempre quedan al final, pero no desaparecen.

### Movimiento que responde al dedo

Todos los botones usan una sola pieza, `Presionable`: al tocar se hunden un poquito (97 %) con un resorte y vuelven al soltar. La animación corre en el **hilo de la interfaz**, así que se ve suave aunque la app esté ocupada cargando datos. Si activas "Reducir movimiento", los giros y rebotes se cambian por fundidos cortos.

### La IA casi al instante

Cuando pediste que la IA fuera más rápida, primero se midió dónde se iba el tiempo. La sorpresa: no era el modelo, era la **fila** del plan gratuito. A veces tu consulta espera casi un minuto antes de que alguien la atienda, y la app la esperaba hasta 15 segundos antes de probar otro modelo.

La solución se parece a pedir un taxi en dos aplicaciones a la vez:

```
0 s   ──► le pregunto al modelo rápido A
2 s   ──► ¿A no ha contestado? le pregunto también a B (A sigue en lo suyo)
        ──► uso la primera respuesta que llegue; la otra se ignora
```

Además, los modelos ligeros ("Lite") van primero: escriben más rápido y, para palabras de A1, contestan igual de bien. Antes de este cambio una búsqueda tardaba de 9 a 52 segundos; ahora la mitad tarda 1 o 2 segundos.

### Lo que encontró la revisión final

- **No comparar con todo.** Para armar las 4 opciones, la app revisaba todas tus palabras para cada ficha. Con 5.000 palabras tardaba 60 ms en el computador (mucho más en un celular sencillo). Ahora se detiene al encontrar 3 opciones: 5 ms.
- **No depender solo del color.** La opción correcta (verde) y la que fallaste (rojo) solo se distinguían por el color, que algunas personas no ven bien. Ahora llevan ✓ y ✗, y el lector de pantalla dice "correcta" o "incorrecta".
- **El documento debe decir la verdad.** El sistema de diseño decía que la app usaba vidrio (blur), pero Cartulina terminó con papel sólido y sin pestañas. Se corrigió el documento.

### Glosario de la Fase 4

- **Notificación local:** un aviso que programa el propio celular, sin internet.
- **Permiso:** lo que la app le pide a Android antes de hacer algo delicado, como mostrar avisos.
- **Transacción:** un grupo de cambios en la base que se hacen todos o ninguno.
- **Valor por defecto:** el que se usa cuando no hay nada guardado o lo guardado no sirve.
- **Opción falsa (distractor):** una respuesta incorrecta que se ve creíble.
- **Sorteo con peso:** un sorteo donde algunos tienen más probabilidad que otros.
- **Hilo de la interfaz:** la parte del celular que dibuja la pantalla; si las animaciones corren ahí, no se traban.
