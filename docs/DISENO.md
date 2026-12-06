# Sistema de diseño de Eco: Cartulina

Eco se ve como una ficha de estudio de papel: renglones azules, margen rojo y el texto apoyado en las líneas. La interfaz alrededor es limpia, con inspiración iOS: esquinas redondeadas, sombras suaves y espacio generoso.

Todos los valores viven en `src/ui/tokens.ts`. Ninguna pantalla escribe un color o un tamaño a mano.

## Color

| Uso | Claro | Oscuro |
|---|---|---|
| Fondo | `#EEF2F7` | `#0F1724` |
| Superficie (listas, tarjetas) | `#FFFFFF` | `#172131` |
| Ficha (papel) | `#FDFEFF` | `#182235` |
| Renglón | `#D3E0F2` | `#26344D` |
| Margen rojo | `#E5484D` | `#F0686C` |
| Texto | `#1F2A44` | `#E8EEF8` |
| Texto suave | `#56617A` | `#9AA7BE` |
| Acento (tinta azul) | `#2B59C3` | `#8DB0FF` |

Calificaciones: Otra vez (rojo), Difícil (ámbar), Bien (tinta azul), Fácil (verde). Además del color, cada una lleva su palabra escrita, para que nadie dependa solo del color.

**Regla de contraste:** cada color de texto (incluidos los de calificación) se lee con 4.5:1 o más sobre el fondo, las superficies y la ficha, en los dos modos. Lo verifica una prueba automática (`src/ui/tokens.test.ts`).

## Letra

- **Literata** (con serifa, diseñada para leer en pantalla): las palabras y frases en inglés, los títulos y los números grandes.
- **Figtree** (sin serifa, redonda y clara): botones, etiquetas y textos de la interfaz.
- El **renglón mide 32**: los textos de la ficha usan altura de línea 32 o 64 para apoyarse en las líneas.
- **Letra grande del celular:** los renglones se separan según el tamaño de letra del sistema y la línea roja baja si la cabecera crece, así el texto sigue apoyado en las líneas.

## Medidas

- Espacios: 4, 8, 12, 16, 20, 24, 32, 40, 56.
- Esquinas: íconos 10, botones 14, tarjetas 18, fichas 26, píldoras redondas.
- Todo lo que se toca mide **48 o más**.

## Movimiento

Las animaciones son una prioridad de Eco. Reglas:

1. **La ficha se voltea como papel de verdad:** giro 3D con perspectiva y un resorte con peso que rebota un poco al asentarse (`resortes.volteo`). El reverso nunca se ve en espejo.
2. **Deslizar sigue al dedo** y se puede soltar a mitad de camino: la ficha vuelve con `resortes.retorno`.
3. **Las fichas de atrás se ven apiladas** (más pequeñas y transparentes) y suben cuando pasas una.
4. **Al calificar:** un color suave, un pequeño rebote y vibración.
5. **Listas:** entran escalonadas (45 ms entre elementos).
6. **Todo corre en el hilo de la interfaz** (Reanimated), sin bloquear la app.
7. **Reducir movimiento:** si el celular lo tiene activado, los giros y rebotes se cambian por transiciones simples.

## Vidrio (blur)

El desenfoque cuesta rendimiento en Android. Solo va en la barra de pestañas, los encabezados y las hojas modales, y tiene una versión semitransparente sin blur para celulares de gama baja.

## Modo claro y oscuro

Por ahora siguen el tema del celular. En Ajustes (Fase 4) se podrá elegir claro, oscuro o automático.
