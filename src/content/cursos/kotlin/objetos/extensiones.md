---
titulo: "Funciones de extensión"
resumen: "Añadir funciones y propiedades calculadas a cualquier tipo, incluso a los de Kotlin, con funciones y propiedades de extensión; qué no pueden hacer y por qué la biblioteca de Kotlin está llena de ellas."
minutos: 12
orden: 10
---

¿Y si quisieras que **todos** los `Int` supieran decir si son pares, como si `esPar` viniera de serie? No puedes cambiar el código de `Int`: viene con Kotlin. Pero sí puedes **ampliarlo**. Una **función de extensión** añade una función nueva a un tipo que ya existe, sea tuyo o no, y se usa como si siempre hubiera estado ahí.

## Ampliar un tipo de Kotlin

```kotlin title="Extension.kt"
val Int.esPar: Boolean
    get() = this % 2 == 0

fun Int.veces(accion: () -> Unit) {
    repeat(this) { accion() }
}

fun String.capitalizada(): String =
    replaceFirstChar { it.uppercase() }

fun main() {
    println(10.esPar)
    println(7.esPar)
    println("hola mundo".capitalizada())

    3.veces {
        println("¡Hurra!")
    }
}
```

```salida
true
false
Hola mundo
¡Hurra!
¡Hurra!
¡Hurra!
```

- `fun String.capitalizada()` es una función normal, con un detalle: el **tipo y un punto** delante del nombre. Ese tipo se llama **receptor**: es a quién se le añade la función.
- Dentro, **`this`** es el valor concreto sobre el que se llama: `"hola mundo"`. Como en los métodos, puedes omitirlo: `replaceFirstChar` es `this.replaceFirstChar`.
- `val Int.esPar: Boolean get() = …` es una **propiedad de extensión**: siempre calculada, con su `get()`.
- Se usan exactamente igual que lo que el tipo ya traía: `10.esPar`, `"hola".capitalizada()`.

> [!aviso] `capitalize()` está obsoleta
>
> En tutoriales antiguos verás `"hola".capitalize()`. Está marcada como obsoleta (*deprecated*) desde Kotlin 1.5 y IntelliJ la tacha. La forma actual es `replaceFirstChar { it.uppercase() }`, como en el ejemplo.

## Ya las usabas

`map`, `filter`, `sortedBy`, `sum`, `isNotEmpty`, `repeat`… casi todo lo que usas sobre listas y textos son **funciones de extensión** de la biblioteca de Kotlin. Por eso funcionan igual sobre cualquier `List`, venga de donde venga: no están dentro de la clase, sino añadidas desde fuera. Con <kbd>Cmd</kbd> + clic (o <kbd>Ctrl</kbd> + clic) sobre `filter` en IntelliJ lo puedes comprobar: verás `public inline fun <T> Iterable<T>.filter(…)`.

## Lo que no pueden hacer

Una extensión **no cambia la clase**: es una función aparte que se escribe como si estuviera dentro. Eso tiene dos consecuencias.

No puede añadir **datos guardados**, porque no hay dónde guardarlos:

```kotlin title="Guardada.kt" falla
val Int.contador: Int = 0
```

```salida
Guardada.kt:1:25: error: extension property cannot be initialized because it has no backing field.
```

Y no puede ver lo **privado** de la clase (lo verás en la lección de visibilidad): solo usa lo que cualquiera podría usar desde fuera.

## Con tus propios tipos

Las extensiones también sirven para tus tipos, por ejemplo para añadir funciones que solo tienen sentido en una parte del programa, sin cargar la clase con todo:

```kotlin title="Tareas.kt"
data class Tarea(val texto: String, val hecha: Boolean = false)

fun Tarea.alternada() = copy(hecha = !hecha)

val Tarea.linea: String
    get() = "${if (hecha) "✅" else "⬜"} $texto"

fun List<Tarea>.pendientes() = filter { !it.hecha }

fun main() {
    val tareas = listOf(
        Tarea("Comprar leche", hecha = true),
        Tarea("Estudiar Kotlin").alternada(),
        Tarea("Regar las plantas"),
    )

    tareas.forEach { println(it.linea) }
    println("Pendientes: ${tareas.pendientes().size}")
}
```

```salida
✅ Comprar leche
✅ Estudiar Kotlin
⬜ Regar las plantas
Pendientes: 1
```

Fíjate en `fun List<Tarea>.pendientes()`: una extensión solo para listas **de tareas**. En una `List<Int>` no existe. Y `forEach { … }` es otra extensión de la biblioteca: un `for` en forma de función.

> [!consejo] ¿Método o extensión?
>
> Si es parte esencial del tipo y necesita sus datos privados, método dentro de la clase. Si es una utilidad que se apoya en lo público, o amplía un tipo que no es tuyo, extensión. Pon tus extensiones en un archivo con nombre claro, como `Extensiones.kt` o `TareaExtensiones.kt`.

> [!nota] Diferencia con Swift
>
> En Swift se abre un bloque `extension Tipo { … }` y dentro se añade todo junto; además, sirve para adoptar protocolos aparte y para dar implementaciones por defecto a un protocolo (lo que en Kotlin se hace dentro de la propia interfaz). En Kotlin se extiende función a función.

> [!resumen] En resumen
>
> `fun Tipo.nombre() { … }` añade una función a un tipo existente, incluidos los de Kotlin; `val Tipo.nombre: T get() = …` añade una propiedad calculada. Dentro, `this` es el receptor. Se usan como si fueran del tipo, pero no lo cambian: no pueden guardar datos ni ver lo privado. Gran parte de la biblioteca de Kotlin (`map`, `filter`, `repeat`…) son extensiones.

> [!ejercicio] Practica
>
> 1. Añade a `Double` una propiedad `enPesos` que lo devuelva como texto con el signo: `"$45.5"`.
> 2. Añade a `String` una función `esPalindromo()` (pista: compara `lowercase()` con `lowercase().reversed()`).
> 3. Añade a `List<Int>` una función `promedioOCero()` que devuelva 0.0 si la lista está vacía.
> 4. Escribe una extensión `fun Figura.esMasGrandeQue(otra: Figura): Boolean` para la interfaz de la lección anterior.

> [!nota] Esta lección en Swift
>
> [Extensiones](/cursos/swift/objetos/extensiones.html): en Swift, los bloques `extension` añaden de todo a un tipo y también dan implementaciones por defecto a los protocolos.
