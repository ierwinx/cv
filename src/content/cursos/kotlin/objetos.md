---
titulo: "Tus propios tipos: clases, interfaces y más"
resumen: "Programación orientada a objetos con Kotlin: crear tus propios tipos con `class`, `data class` y `enum class`, darles propiedades y métodos, entender las referencias y describir capacidades comunes con interfaces."
icono: "🧩"
orden: 2
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Crear tus propios tipos con `class` y usarlos como cualquier tipo de Kotlin
> - Darles propiedades guardadas y calculadas, métodos y constructores
> - Entender qué significa que un objeto sea una referencia, y usar `data class` para los datos
> - Modelar opciones cerradas con `enum class` y `sealed interface`
> - Describir lo que tienen en común varios tipos con interfaces, y ampliar tipos con funciones de extensión
> - Heredar de una clase con `open`, y saber cuándo es mejor una interfaz
> - Proteger los datos de un tipo con la visibilidad
> - Escribir funciones y clases genéricas, que sirven para cualquier tipo

En Fundamentos usaste los tipos que trae Kotlin: `Int`, `String`, listas, mapas. Te bastaban para programas pequeños, pero en el proyecto de la lista de tareas ya notaste el límite: una tarea era **dos cosas sueltas** (un texto en una lista y un `Boolean` en otra) que tenías que mantener sincronizadas a mano. En este módulo aprenderás a crear el tipo `Tarea`, con todo lo que una tarea es y sabe hacer, en un solo sitio.

Así es como está construido todo en Kotlin y en Android. `String` o `List` son tipos escritos con las mismas herramientas que vas a aprender, y en Jetpack Compose el estado de cada pantalla será un tipo tuyo.

## Un proyecto nuevo, un paquete por lección

Crea un proyecto nuevo de IntelliJ IDEA llamado `Objetos`, igual que el de Fundamentos (Kotlin, Gradle, JDK 21).

En este módulo cada lección declara tipos con nombres que se repiten (`Tarea`, `Producto`…), y dos tipos con el mismo nombre en el mismo proyecto chocan, igual que pasaba con las funciones. La solución profesional es separar cada lección en su propio **paquete** (una carpeta con nombre):

1. En el panel **Project**, haz clic derecho sobre `src/main/kotlin` → **New → Package** y escribe el nombre de la lección sin acentos ni guiones, por ejemplo `propiedades`.
2. Haz clic derecho sobre ese paquete → **New → Kotlin Class/File → File** y crea el archivo de la lección.

IntelliJ pondrá en la primera línea del archivo algo como `package propiedades`. Déjala: indica a qué paquete pertenece. Los ejemplos de las lecciones no la muestran, para ir al grano. Dentro de cada paquete puedes repetir nombres sin problema.

Todos los ejemplos están probados con Kotlin 2.
