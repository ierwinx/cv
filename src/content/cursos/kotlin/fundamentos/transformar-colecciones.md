---
titulo: "Transformar colecciones: map, filter y fold"
resumen: "Las funciones que convierten bucles de cinco líneas en una: `map`, `filter`, `fold`, `sortedBy`, `firstOrNull`, `any`, `all`, `count` y cómo encadenarlas."
minutos: 13
orden: 28
---

En la lección de recorrer listas construiste listas nuevas con un bucle: una lista mutable vacía, un `for`, un `if`, un `add`. Te dijimos que había atajos. Ahora que sabes qué es una lambda, ya puedes usarlos. Son de lo que más vas a escribir en Kotlin.

## `map`: transformar cada elemento

```kotlin title="Map.kt"
fun main() {
    val precios = listOf(120, 45, 300)

    val conIva = precios.map { it * 116 / 100 }
    val etiquetas = precios.map { "$$it" }

    println(conIva)
    println(etiquetas)
}
```

```salida
[139, 52, 348]
[$120, $45, $300]
```

`map` recorre la lista, aplica la lambda a cada elemento y devuelve una **lista nueva** con los resultados, en el mismo orden. Es exactamente la función `aplicar` que escribiste en la lección anterior… pero ya viene hecha. El resultado puede ser de otro tipo: de `List<Int>` a `List<String>`, por ejemplo.

## `filter`: quedarse con algunos

```kotlin title="Filter.kt"
fun main() {
    val precios = listOf(120, 45, 300, 80, 15)

    val baratos = precios.filter { it < 100 }
    println(baratos)
}
```

```salida
[45, 80, 15]
```

`filter` recibe una lambda que responde `true` o `false` para cada elemento, y devuelve una lista con los que dieron `true`. Compara con lo que escribiste hace unas lecciones:

```kotlin
val baratos = mutableListOf<Int>()
for (precio in precios) {
    if (precio < 100) {
        baratos.add(precio)
    }
}
```

Cinco líneas y una lista mutable contra una línea y una lista que no cambia. Y `filter` **dice** lo que hace.

## `fold`: combinar todo en un valor

```kotlin title="Fold.kt"
fun main() {
    val precios = listOf(120, 45, 300)

    val total = precios.fold(0) { acumulado, precio ->
        acumulado + precio
    }

    println(total)
    println(precios.sum())
}
```

```salida
465
465
```

`fold` empieza con un valor inicial (`0`) y va combinándolo con cada elemento: `0 + 120 = 120`, `120 + 45 = 165`, `165 + 300 = 465`. Es el patrón de acumular, en una línea. Para sumar, Kotlin ya tiene `sum()`, pero `fold` sirve para cualquier combinación: multiplicar, construir un texto, quedarte con el más largo…

(Existe también `reduce`, que usa el primer elemento como valor inicial. Con una lista vacía lanza una excepción, así que `fold` es más seguro.)

## Buscar y preguntar

| Escribes | Devuelve |
| --- | --- |
| `lista.firstOrNull { … }` | El primer elemento que cumple la condición, o `null`. |
| `lista.any { … }` | `true` si **alguno** la cumple. |
| `lista.all { … }` | `true` si **todos** la cumplen. |
| `lista.count { … }` | Cuántos la cumplen. |

```kotlin title="Preguntar.kt"
fun main() {
    val edades = listOf(15, 22, 17, 34, 19)

    println(edades.firstOrNull { it >= 18 } ?: 0)
    println(edades.any { it < 16 })
    println(edades.all { it > 10 })
    println(edades.count { it >= 18 })
}
```

```salida
22
true
true
3
```

## Ordenar con tu propio criterio

`sorted()` ordena de menor a mayor. Con `sortedBy` le dices **por qué valor** ordenar cada elemento:

```kotlin title="Ordenar.kt"
fun main() {
    val nombres = listOf("Sofía", "ana", "Luis", "Bea")

    println(nombres.sortedBy { it.length })
    println(nombres.sortedBy { it.lowercase() })
    println(nombres.sortedByDescending { it.length })
}
```

```salida
[ana, Bea, Luis, Sofía]
[ana, Bea, Luis, Sofía]
[Sofía, Luis, ana, Bea]
```

La primera ordena por longitud; la segunda, alfabéticamente sin importar mayúsculas (la promesa pendiente de la lección de ordenar). Aquí, por casualidad, coinciden. `sortedByDescending` lo hace de mayor a menor.

## Encadenar

Como cada una devuelve una lista nueva, puedes encadenarlas. Se leen de arriba abajo como una receta:

```kotlin title="Encadenar.kt"
fun main() {
    val notas = listOf(8, 4, 10, 6, 9, 5)

    val resultado = notas
        .filter { it >= 6 }
        .sortedDescending()
        .map { "⭐ $it" }

    println(resultado)
}
```

```salida
[⭐ 10, ⭐ 9, ⭐ 8, ⭐ 6]
```

"Toma las notas, quédate con las aprobadas, ordénalas de mayor a menor y ponles una estrella". Escribir cada paso en su línea, empezando por el punto, hace la cadena muy fácil de leer.

> [!consejo] ¿Bucle o `map`/`filter`?
>
> Para transformar, filtrar o resumir una lista, `map`, `filter` y `fold` son más claros y menos propensos a errores. Para lo que tenga varios pasos con `break`, entrada de la persona o muchas condiciones, un `for` sigue siendo perfectamente válido. No es una competición: elige lo que se lea mejor.

> [!resumen] En resumen
>
> `map` transforma cada elemento; `filter` se queda con los que cumplen una condición; `fold(inicial) { … }` los combina en un valor. `firstOrNull`, `any`, `all` y `count` responden preguntas. `sortedBy` y `sortedByDescending` ordenan con tu criterio. Todas devuelven algo nuevo sin tocar el original, así que se pueden encadenar.

> [!ejercicio] Practica
>
> 1. Con `listOf(3, 7, 2, 9)`, obtén sus cuadrados con `map` y súmalos con `fold` (y luego con `sum()`).
> 2. Con una lista de palabras, quédate con las que empiezan por "a" (`startsWith`) y pásalas a mayúsculas, en una cadena.
> 3. Con una lista de precios, comprueba si **todos** son menores que 1000 y cuántos superan 200.
> 4. Ordena una lista de nombres por longitud, de la más larga a la más corta.
> 5. Reescribe con `filter`, `map` y `sum` el ejercicio de gastos de la lección "Recorrer y ordenar listas".

> [!nota] Esta lección en Swift
>
> [Transformar colecciones: map, filter y reduce](/cursos/swift/fundamentos/transformar-colecciones.html): las mismas funciones con `$0`.
