---
titulo: "Tu primer proyecto en Xcode"
resumen: "Creas un proyecto de línea de comandos en Xcode, activas el modo Swift 6, lo ejecutas con ⌘R y aprendes a moverte por las cuatro zonas de la ventana."
minutos: 12
orden: 5
---

Un archivo suelto está bien para probar, pero las apps de verdad tienen decenas de archivos, imágenes y ajustes. Para organizarlo todo, Xcode trabaja con **proyectos**. En esta lección creas el tuyo, sin salir todavía de la terminal: un programa de línea de comandos, el más sencillo que existe.

## Crear el proyecto

1. Abre Xcode. En la ventana de bienvenida pulsa **Create New Project…** (o, desde el menú, **File → New → Project…**, <kbd>⇧</kbd> + <kbd>⌘</kbd> + <kbd>N</kbd>).
2. Arriba, elige la pestaña **macOS**. Entre las plantillas, selecciona **Command Line Tool** y pulsa **Next**.
3. Rellena las opciones:

| Opción | Qué poner | Para qué sirve |
| --- | --- | --- |
| Product Name | `Saludos` | El nombre del programa. |
| Team | None | Solo hace falta para publicar o instalar en un aparato. |
| Organization Identifier | `com.tunombre` | Un identificador al revés, como un dominio. Junto al nombre forma el identificador único de tu app. |
| Language | Swift | |

4. Pulsa **Next**, elige tu carpeta `curso-swift/modulo-0` y pulsa **Create**. Si ves la casilla **Create Git repository**, puedes dejarla como esté: no la usaremos todavía.

## Activar el modo Swift 6

Las plantillas de Xcode todavía crean los proyectos en el modo de lenguaje Swift 5, por compatibilidad. Este curso usa Swift 6, así que lo cambiamos ahora, una sola vez por proyecto:

1. En la columna de la izquierda, pulsa la primera línea: el **icono azul** con el nombre del proyecto, `Saludos`.
2. En el centro aparecen los ajustes. En la lista **TARGETS**, selecciona `Saludos`.
3. Arriba, pulsa la pestaña **Build Settings**.
4. En el buscador de la derecha escribe `Swift Language Version`.
5. Cambia su valor a **Swift 6**.

> [!nota] Qué es un target
>
> Un proyecto puede producir varias cosas a la vez: una app de iPhone, su widget, su versión de Mac. Cada una es un **target** (un "objetivo"), con sus propios ajustes. Tu proyecto solo tiene uno, `Saludos`, así que no hay pérdida.

## Las cuatro zonas de Xcode

Vuelve al código pulsando `main.swift` en la columna de la izquierda. La ventana de Xcode tiene siempre la misma estructura:

| Zona | Dónde | Para qué | Mostrar u ocultar |
| --- | --- | --- | --- |
| Navegador | Izquierda | Los archivos del proyecto, los errores, las búsquedas. | <kbd>⌘</kbd> + <kbd>0</kbd> |
| Editor | Centro | Donde escribes el código. | Siempre visible |
| Inspectores | Derecha | Detalles del archivo o del elemento seleccionado. Por ahora no lo necesitas. | <kbd>⌥</kbd> + <kbd>⌘</kbd> + <kbd>0</kbd> |
| Área de depuración | Abajo | La **consola**: donde aparece lo que imprime tu programa. | <kbd>⇧</kbd> + <kbd>⌘</kbd> + <kbd>Y</kbd> |

Arriba, en la barra de herramientas, está el botón **Run** (el triángulo ▶) y, a su lado, el **Stop** (el cuadrado ■).

## Lo que trae `main.swift`

```swift title="main.swift"
//
//  main.swift
//  Saludos
//
//  Created by Erwin on 2/12/26.
//

import Foundation

print("Hello, World!")
```

- Las líneas que empiezan por `//` son **comentarios**: notas para las personas que el compilador ignora. Xcode pone ahí el nombre del archivo, del proyecto y quién lo creó.
- `import Foundation` trae la biblioteca básica de Apple (fechas, archivos, red…). Para un `print` no hace falta, pero no estorba; ya veremos para qué sirve.
- Y luego, tu viejo conocido: `print`.

> [!nota] ¿Por qué se llama main.swift?
>
> El archivo `main.swift` es especial: es **donde empieza el programa**. Sus líneas se ejecutan de arriba abajo, igual que tu `hola.swift` de la lección anterior. En un proyecto con muchos archivos, solo este puede tener código "suelto" como el `print`; los demás contendrán definiciones que aprenderás en los próximos módulos.

## Ejecutarlo

Pulsa <kbd>⌘</kbd> + <kbd>R</kbd> o el botón ▶. Xcode compila el proyecto, lo ejecuta y abre la consola abajo:

```salida
Hello, World!
Program ended with exit code: 0
```

La segunda línea la escribe Xcode, no tu programa: te avisa de que terminó. Un **código de salida 0** significa "todo fue bien"; cualquier otro número indica que algo falló.

> [!consejo] Si no ves la consola
>
> Pulsa <kbd>⇧</kbd> + <kbd>⌘</kbd> + <kbd>C</kbd> (**View → Debug Area → Activate Console**). Si el área de abajo aparece partida en dos, la consola es la mitad derecha.

## Hazlo tuyo

Cambia el contenido para que diga algo tuyo, y ejecuta otra vez:

```swift title="main.swift"
import Foundation

print("Hola desde mi primer proyecto")
print("Este programa se ha compilado en modo Swift 6")
print("10 dividido entre 4 da", 10 / 4)
```

```salida
Hola desde mi primer proyecto
Este programa se ha compilado en modo Swift 6
10 dividido entre 4 da 2
Program ended with exit code: 0
```

¿`10 / 4` da `2` y no `2.5`? No es un error: cuando divides dos números enteros, Swift te da un resultado entero. Lo entenderás a fondo en la lección de números del próximo módulo. Por ahora, apúntalo como la primera pregunta que te ha hecho el lenguaje.

## Tres atajos que usarás siempre

| Atajo | Qué hace |
| --- | --- |
| <kbd>⌘</kbd> + <kbd>R</kbd> | Compila y ejecuta. |
| <kbd>⌘</kbd> + <kbd>B</kbd> | Solo compila. Útil para ver si hay errores sin ejecutar nada. |
| <kbd>⌘</kbd> + <kbd>.</kbd> | Detiene el programa que se está ejecutando. |

> [!consejo] Mientras aprendes, escribe tú
>
> Xcode autocompleta nombres mientras escribes (pulsa <kbd>Tab</kbd> o <kbd>Intro</kbd> para aceptar una sugerencia), y las versiones recientes pueden sugerir **líneas enteras** en gris, generadas por inteligencia artificial. Es muy cómodo cuando ya sabes, pero mientras aprendes te roba justo el ejercicio que necesitas. Si lo ves, puedes desactivar el completado predictivo en los ajustes de Xcode, sección **Text Editing**.

> [!resumen] En resumen
>
> Un proyecto de Xcode agrupa los archivos y ajustes de un programa. La plantilla **Command Line Tool** crea uno con `main.swift`, donde empieza la ejecución. Cambia siempre **Swift Language Version** a Swift 6 en **Build Settings**. <kbd>⌘</kbd> + <kbd>R</kbd> compila y ejecuta, y lo que imprime el programa aparece en la consola, abajo.

> [!ejercicio] Practica
>
> 1. Oculta y vuelve a mostrar el navegador y el área de depuración con sus atajos.
> 2. Escribe `Print` con mayúscula en una línea y pulsa <kbd>⌘</kbd> + <kbd>B</kbd>. Fíjate en dónde y cómo te marca Xcode el error. Arréglalo.
> 3. Añade un `print` con tu nombre, otro con tu edad calculada como una resta (por ejemplo `2026 - 1990`) y ejecuta.
> 4. Cierra Xcode, abre la carpeta del proyecto en el Finder y haz doble clic en `Saludos.xcodeproj`. Así se vuelve a abrir un proyecto.

> [!nota] Esta lección en Kotlin
>
> [Tu primer proyecto en IntelliJ IDEA](/cursos/kotlin/primeros-pasos/tu-primer-proyecto.html): un proyecto con Gradle, el mismo sistema que usa Android.
