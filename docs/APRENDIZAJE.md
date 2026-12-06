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
