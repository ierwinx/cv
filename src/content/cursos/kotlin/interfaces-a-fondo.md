---
titulo: "Compose a fondo: controles, gestos y pantallas grandes"
icono: "🎛️"
orden: 5
resumen: "Todo lo que le faltaba a tu caja de herramientas de Jetpack Compose: contraseñas, foco y teclado, casillas, botones de opción, menús, fechas, colores, progreso, cuadrículas, pestañas, búsqueda, `CompositionLocal`, gestos, animaciones, `Canvas`, tabletas y plegables, modo oscuro y accesibilidad. Termina con una app de biblioteca de lecturas que los usa todos."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Pedir contraseñas, textos largos y correos, y mover el foco de un campo a otro
> - Usar casillas, botones de opción, menús desplegables, fechas, horas y colores
> - Mostrar progreso, organizar en cuadrículas, separar la app en pestañas y buscar
> - Compartir datos con toda la pantalla con `CompositionLocal` y un `ViewModel` compartido
> - Responder a gestos, animar cambios y dibujar con `Canvas`
> - Aprovechar las pantallas grandes de tabletas y plegables
> - Hacer apps que se vean bien en modo oscuro y que cualquiera pueda usar

En el módulo anterior aprendiste lo esencial de Jetpack Compose: composables, estado, listas, navegación y `ViewModel`. Con eso ya hiciste una app de verdad. Pero si abres cualquier app de tu teléfono verás muchas cosas más: campos de contraseña, menús desplegables, calendarios, una barra de navegación abajo, un buscador, tarjetas que se arrastran, animaciones y, en una tableta, un panel con la lista y el detalle lado a lado.

Este módulo las recorre una a una. No hay ideas nuevas tan grandes como en el anterior: casi todo funciona con lo que ya sabes (estado, el patrón de valor y aviso, `Modifier`, `ViewModel`). Cada lección suma piezas a tu caja de herramientas.

## Cómo vas a trabajar

Crearás un proyecto nuevo, `MasInterfaces`, con un paquete por lección, como en el módulo anterior. En la última lección crearás otro, `Biblioteca`, con la app completa.

Algunas cosas no existen en Compose, como el selector de color, y otras solo existen aquí, como la casilla de tres estados. Cuando pase, la lección te dice qué hacer.

Todos los ejemplos están probados con Kotlin 2 y Jetpack Compose (Material 3), para Android 15 (API 35) en adelante.
