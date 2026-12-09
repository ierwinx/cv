---
titulo: "Jetpack Compose: tus primeras pantallas"
icono: "📱"
orden: 4
resumen: "Crear pantallas para Android con Jetpack Compose: funciones `@Composable`, texto e imágenes, `Modifier`, filas y columnas, estado con `remember`, controles, listas, navegación, hojas y diálogos, un `ViewModel` con `StateFlow` y datos que se cargan con corrutinas. Termina con tu lista de tareas convertida en app."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Explicar qué es una interfaz **declarativa** y escribir tus propias funciones `@Composable`
> - Mostrar texto, iconos e imágenes, y ajustarlos con `Modifier`
> - Colocar las cosas en pantalla con `Column`, `Row` y `Box`
> - Hacer pantallas que cambian con `remember` y `mutableStateOf`, y recoger lo que escribe la persona con campos y controles
> - Mostrar listas, navegar entre pantallas y abrir hojas y diálogos
> - Separar la lógica en un `ViewModel` y cargar datos sin congelar la pantalla
> - Convertir tu lista de tareas de la terminal en una app de verdad

Llevas tres módulos escribiendo programas que hablan por la terminal. Ya sabes guardar datos, crear tus propios tipos y esperar sin bloquear. Ahora toca lo que se ve: **pantallas** con textos, botones, listas y campos para escribir, en un teléfono Android.

Las vas a construir con **Jetpack Compose**, el sistema de interfaces que Google recomienda para toda app nueva. Con Compose no dibujas la pantalla paso a paso: **describes** cómo debe verse para los datos que tienes, y Compose se encarga de dibujarla, y de redibujarla cuando los datos cambian. Lo usaste sin saberlo en [Tu primera app](/cursos/kotlin/primeros-pasos/tu-primera-app.html); ahora entenderás cada línea.

Lo bueno: casi todo lo que aprendiste sigue valiendo. Cada pieza de pantalla es una función, las lambdas se escriben detrás de los paréntesis, los `when` deciden qué se muestra, las `data class` guardan el estado y las corrutinas cargan los datos. Compose junta todas esas piezas.

## Cómo vas a trabajar

Se acabaron los proyectos de consola: en este módulo trabajarás en **Android Studio**. En la primera lección crearás el proyecto `Interfaces` y, dentro, un paquete por lección, como en los módulos anteriores. No hace falta ejecutar la app cada vez: la **vista previa** de Android Studio muestra cada pantalla mientras escribes, y con su modo interactivo puedes tocar sus botones ahí mismo.

En la última lección crearás un segundo proyecto, `Tareas`, con la app completa.

Todos los ejemplos están probados con Kotlin 2 y Jetpack Compose, para Android 15 (API 35) en adelante.
