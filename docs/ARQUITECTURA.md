# Arquitectura de Eco

## Capas

```
 src/app       pantallas (Expo Router: cada archivo es una pantalla; los _layout.tsx arman la navegación)
     │
     ▼
 src/features  cada sección: su pantalla, su estado (useState) y la unión con los datos
     │
     ├──► src/domain    lógica pura: repaso (FSRS), escalera, sesión diaria, niveles, costos
     ├──► src/data      SQLite: tablas, migraciones, consultas, mazo base A1
     ├──► src/ai        proveedores de IA, prompts, validación, caché y tope de gasto
     └──► src/services  voz, notificaciones, respaldo, almacenamiento seguro

 src/ui        componentes visuales, tokens de diseño y animaciones (la usan las pantallas)
```

### Reglas

1. **`domain/` no importa nada de React, Expo ni SQLite.** Recibe datos y devuelve datos. Por ejemplo, `programarRevision(ficha, calificacion, ahora)` devuelve el nuevo estado de la ficha. Por eso se prueba sin celular.
2. **Las pantallas nunca llaman a la IA directamente:** pasan por `ai/`, que valida la respuesta, guarda en caché, mide el costo y aplica el tope mensual.
3. **Colores, tamaños, espaciados, radios y duraciones solo desde `src/ui/tokens`.**
4. **Fechas en UTC** en la base de datos; se convierten a la hora de Bogotá solo al mostrarlas.

## Modelo de datos (borrador)

```
notes ──< cards ──< review_logs
  │
  ├──< note_tags >── tags
  └──< mistakes

sessions   ai_usage   ai_cache   settings
```

- **notes:** la palabra o frase, significado, ejemplo, nivel CEFR, origen (mazo base, cuaderno o IA), notas y **etapa** de la escalera (1 a 5).
- **cards:** dos por nota. *Reconocer* (inglés → español) y *producir* (español → inglés), cada una con su estado de repaso (próxima fecha, estabilidad, dificultad, fallos).
- **review_logs:** cada respuesta: ficha, fecha, calificación, tiempo y modo (sesión, solo fichas).
- **tags / note_tags:** etiquetas como "Unidad 3" o la fecha de la clase.
- **mistakes:** errores que corrigió la IA, ligados a su nota.
- **sessions:** un registro por día estudiado (para la racha).
- **ai_usage:** cada llamada a la IA con tokens y costo en USD y COP.
- **ai_cache:** respuestas guardadas para no pagar dos veces lo mismo.
- **settings:** ajustes de la app.

## La escalera de dominio

```
1 Reconocer → 2 Recordar → 3 Escribir → 4 Completar frase → 5 Crear oración
```

- **Sube** con 2 aciertos ("Bien" o "Fácil") seguidos, en días distintos.
- **Baja** una etapa con "Otra vez". "Difícil" la deja igual.
- **Dominada:** etapa 4 o más y el algoritmo calcula que la recordarás por 21 días o más.
- Con el 70 % de un nivel dominado, la app propone desbloquear el siguiente.

## Dónde vive cada cosa (al cerrar la Fase 2)

```
src/domain/srs        cuándo vuelve una ficha (FSRS)
src/domain/session    arma la sesión del día y repite al final lo que vuelve en minutos
src/domain/ladder     escalera: qué ejercicio sale según la etapa y el hueco de la frase
src/domain/respuesta  revisa lo escrito: bien, casi o mal
src/domain/temas      sugiere el tema de una palabra nueva y reconoce la gramática
src/domain/buscar     busca una palabra entera en tus notas y la resalta
src/domain/texto      limpieza común: sin mayúsculas, sin tildes, palabras y formas
src/domain/tiempo     días en hora de Bogotá

src/data/fichas       fichas: listar, guardar una respuesta, sesión de hoy
src/data/notas        cuaderno: agregar, editar, borrar, repetidas, temas
src/data/semilla      siembra el mazo A1 (mazoA1.ts)

src/services/voz      habla en inglés con la voz elegida (voces.ts las ordena)

src/ui                Flashcard, CardStack, Cartulina, Encabezado, Chip, BotonEscuchar, tokens, tema
```

Una regla práctica que salió de la Fase 2: si una pieza de pantalla se repite en dos lugares, va a `src/ui`.
