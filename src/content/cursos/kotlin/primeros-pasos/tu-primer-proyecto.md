---
titulo: "Tu primer proyecto en IntelliJ IDEA"
resumen: "Creas un proyecto de Kotlin con Gradle en IntelliJ IDEA, lo ejecutas con un clic y aprendes a moverte por las zonas de la ventana y por los archivos que genera."
minutos: 14
orden: 5
---

Un archivo suelto está bien para probar, pero las apps de verdad tienen decenas de archivos, imágenes y ajustes. Para organizarlo todo se usan **proyectos**. En esta lección creas el tuyo, sin salir todavía de la consola: un programa que escribe texto, el más sencillo que existe.

## Crear el proyecto

1. Abre IntelliJ IDEA. En la ventana de bienvenida pulsa **New Project** (o, si ya tienes algo abierto, **File → New → Project…**).
2. En la lista de la izquierda deja seleccionado **New Project** y, en **Language**, elige **Kotlin**. (En algunas versiones aparece directamente un apartado **Kotlin** en esa lista: elígelo.)
3. Rellena las opciones:

| Opción | Qué poner | Para qué sirve |
| --- | --- | --- |
| Name | `Saludos` | El nombre del proyecto. |
| Location | tu carpeta `curso-kotlin/modulo-0` | Dónde se guarda. |
| Build system | **Gradle** | La herramienta que compila el proyecto. Es la misma que usa Android, así que te conviene conocerla desde ya. |
| JDK | **21** | El que instalaste. Si no aparece, despliega la lista y elige **Download JDK…** con la versión 21. |
| Gradle DSL | **Kotlin** | En qué lenguaje se escriben los ajustes de Gradle. |
| Add sample code | Marcado | Crea un `main` de ejemplo. |

4. Pulsa **Create**.

> [!aviso] La primera vez, paciencia
>
> Al crear el primer proyecto, Gradle descarga lo que necesita y lo prepara. Abajo verás una barra de progreso que puede tardar **varios minutos**. No toques nada hasta que termine: si intentas ejecutar antes, fallará. Los siguientes proyectos abren mucho más rápido.

## Los archivos del proyecto

A la izquierda, en el panel **Project** (<kbd>Alt</kbd> + <kbd>1</kbd>; en Mac <kbd>⌘</kbd> + <kbd>1</kbd>), despliega las carpetas. Verás algo así:

```texto
Saludos/
├── build.gradle.kts        ← ajustes del proyecto: versión de Kotlin, Java…
├── settings.gradle.kts     ← el nombre del proyecto
├── gradlew, gradlew.bat    ← lanzadores de Gradle (no los toques)
├── gradle/                 ← más piezas de Gradle (tampoco)
└── src/
    ├── main/kotlin/
    │   └── Main.kt         ← tu código
    └── test/kotlin/        ← las pruebas (las verás más adelante)
```

De todo eso, por ahora solo te importan dos cosas: **tu código va en `src/main/kotlin`** y los ajustes, en `build.gradle.kts`. Ábrelo con doble clic y busca dos líneas parecidas a estas:

```kotlin title="build.gradle.kts"
plugins {
    kotlin("jvm") version "2.x.x"
}

kotlin {
    jvmToolchain(21)
}
```

La primera dice **qué versión de Kotlin usa el proyecto** (debe empezar por 2) y la segunda, **con qué Java se compila**. No cambies nada; solo comprueba que están.

## Las zonas de IntelliJ IDEA

| Zona | Dónde | Para qué |
| --- | --- | --- |
| Project | Izquierda | Los archivos del proyecto. |
| Editor | Centro | Donde escribes el código. |
| Run | Abajo, al ejecutar | La **consola**: donde aparece lo que imprime tu programa. |
| Barra superior | Arriba | El botón **Run** (el triángulo ▶ verde) y el selector de qué ejecutar. |

## Tu código

Abre `src/main/kotlin/Main.kt`. El código de ejemplo cambia según la versión de IntelliJ y trae comentarios con consejos. **Bórralo todo** y escribe:

```kotlin title="Main.kt"
fun main() {
    println("Hola desde mi primer proyecto")
}
```

## Ejecutarlo

A la izquierda de `fun main()`, en el margen, aparece un **triángulo verde**. Púlsalo y elige **Run 'MainKt'**. La primera vez también puedes usar el ▶ de la barra superior; a partir de entonces, <kbd>Shift</kbd> + <kbd>F10</kbd> en Windows y Linux, o <kbd>Control</kbd> + <kbd>R</kbd> en Mac, repite la última ejecución.

Abajo se abre el panel **Run**. Gradle escribe primero unas líneas sobre lo que está haciendo (todas empiezan por `> Task`, como `> Task :compileKotlin`) y, después, aparece tu texto:

```salida
Hola desde mi primer proyecto

BUILD SUCCESSFUL in 2s
```

`BUILD SUCCESSFUL` significa que todo fue bien. Si algo falla, verás `BUILD FAILED` y, encima, el error.

> [!nota] ¿Y el MainKt?
>
> Kotlin mete las funciones de un archivo en un contenedor con el nombre del archivo más `Kt`: las de `Main.kt` viven en `MainKt`. Por eso la ejecución se llama así. No tienes que hacer nada con ello; solo que no te extrañe el nombre.

## Hazlo tuyo

Cambia el contenido para que diga algo tuyo, y ejecuta otra vez. En la salida de abajo, y en las del resto del curso, omitimos las líneas de Gradle:

```kotlin title="Main.kt"
fun main() {
    println("Hola desde mi primer proyecto")
    println("Este programa lo ha compilado Gradle")
    println("10 dividido entre 4 da " + (10 / 4))
}
```

```salida
Hola desde mi primer proyecto
Este programa lo ha compilado Gradle
10 dividido entre 4 da 2
```

¿`10 / 4` da `2` y no `2.5`? No es un error: cuando divides dos números enteros, Kotlin te da un resultado entero. Lo entenderás a fondo en la lección de números del próximo módulo. Por ahora, apúntalo como la primera pregunta que te ha hecho el lenguaje.

## Tres atajos que usarás siempre

| Atajo (Windows / Linux) | Atajo (Mac) | Qué hace |
| --- | --- | --- |
| <kbd>Shift</kbd> + <kbd>F10</kbd> | <kbd>Control</kbd> + <kbd>R</kbd> | Ejecuta de nuevo lo último que ejecutaste. |
| <kbd>Ctrl</kbd> + <kbd>F9</kbd> | <kbd>⌘</kbd> + <kbd>F9</kbd> | Solo compila. Útil para ver si hay errores sin ejecutar nada. |
| <kbd>Ctrl</kbd> + <kbd>F2</kbd> | <kbd>⌘</kbd> + <kbd>F2</kbd> | Detiene el programa que se está ejecutando. |

> [!consejo] Mientras aprendes, escribe tú
>
> IntelliJ autocompleta nombres mientras escribes (pulsa <kbd>Tab</kbd> o <kbd>Intro</kbd> para aceptar una sugerencia), y las versiones recientes sugieren **líneas enteras** en gris, generadas por inteligencia artificial. Es muy cómodo cuando ya sabes, pero mientras aprendes te roba justo el ejercicio que necesitas. Puedes desactivarlo en **Settings → Editor → General → Inline Completion**.

> [!resumen] En resumen
>
> Un proyecto agrupa los archivos y ajustes de un programa. IntelliJ IDEA crea proyectos de Kotlin con **Gradle**, la misma herramienta que usa Android: el código va en `src/main/kotlin` y los ajustes en `build.gradle.kts`. El triángulo verde junto a `fun main()` compila y ejecuta, y lo que imprime el programa aparece abajo, en el panel **Run**.

> [!ejercicio] Practica
>
> 1. Oculta y vuelve a mostrar el panel **Project** con su atajo.
> 2. Escribe `Println` con mayúscula en una línea y ejecuta. Fíjate en cómo te marca IntelliJ el error en el editor **antes** de ejecutar, y en el mensaje que sale abajo. Arréglalo.
> 3. Añade un `println` con tu nombre, otro con tu edad calculada como una resta (por ejemplo `"Edad: " + (2026 - 1990)`) y ejecuta.
> 4. Cierra IntelliJ y vuelve a abrirlo. El proyecto aparece en la lista de la ventana de bienvenida: así se vuelve a abrir un proyecto.

> [!nota] Esta lección en Swift
>
> [Tu primer proyecto en Xcode](/cursos/swift/primeros-pasos/tu-primer-proyecto.html): un proyecto de línea de comandos con el modo Swift 6 activado.
