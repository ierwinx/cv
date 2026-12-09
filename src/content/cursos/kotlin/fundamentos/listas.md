---
titulo: "Listas de valores: List"
resumen: "Guardar muchos valores en orden en una lista: `listOf` y `mutableListOf`, leer por posición, contar, añadir, insertar y quitar elementos, y qué pasa si pides una posición que no existe."
minutos: 12
orden: 20
---

Hasta ahora, cada dato vivía en su propio valor: `nombre`, `edad`, `precio`. Pero ¿y si tienes 30 alumnos, o 500 canciones? No vas a crear `alumno1`, `alumno2`… hasta `alumno30`. Para guardar **muchos valores del mismo tipo, en orden**, Kotlin tiene las **listas**.

## Crear una lista

```kotlin title="Listas.kt"
fun main() {
    val frutas = listOf("manzana", "pera", "uva")
    val notas = listOf(8, 10, 7, 9)

    println(frutas)
    println(notas)
    println(frutas.size)
}
```

```salida
[manzana, pera, uva]
[8, 10, 7, 9]
3
```

Kotlin deduce el tipo: `frutas` es una **`List<String>`** ("lista de textos") y `notas` una **`List<Int>`**. Todos los elementos son del mismo tipo.

`.size` dice cuántos elementos tiene (en los textos era `.length`; en las colecciones, `.size`).

## Leer por posición

Cada elemento ocupa una **posición**, llamada **índice**. Y aquí está la sorpresa: **se empieza a contar desde 0**.

| Índice | 0 | 1 | 2 |
| --- | --- | --- | --- |
| `frutas` | `"manzana"` | `"pera"` | `"uva"` |

Para leer un elemento, escribe su índice entre corchetes:

```kotlin title="Indices.kt"
fun main() {
    val frutas = listOf("manzana", "pera", "uva")

    println(frutas[0])
    println(frutas[2])
    println("El último índice es ${frutas.lastIndex}")
}
```

```salida
manzana
uva
El último índice es 2
```

Con 3 elementos, los índices van del 0 al 2. `lastIndex` es lo mismo que `size - 1`, y `frutas.indices` es el rango `0..2` con todos los índices válidos.

## Fuera de rango: el programa se detiene

¿Y si pides `frutas[5]`? No existe, y Kotlin no se inventa nada: **detiene el programa** con una excepción `ArrayIndexOutOfBoundsException` (o `IndexOutOfBoundsException`), como viste en "Entender los errores".

Antes de leer por índice, asegúrate de que el índice existe. O usa las versiones seguras, que devuelven `null`:

```kotlin title="Seguro.kt"
fun main() {
    val frutas = listOf("manzana", "pera", "uva")
    val vacia = emptyList<String>()

    println(frutas.getOrNull(5) ?: "no existe")
    println(frutas.firstOrNull() ?: "ninguna")
    println(frutas.lastOrNull() ?: "ninguna")
    println(vacia.firstOrNull() ?: "ninguna")
    println(vacia.isEmpty())
}
```

```salida
no existe
manzana
uva
ninguna
true
```

Fíjate en el patrón, el mismo de `toInt()` y `toIntOrNull()`: `first()` **lanza una excepción** si la lista está vacía; `firstOrNull()` devuelve `null`. Y en cómo se crea una lista vacía: hay que decir el tipo (`emptyList<String>()`), porque sin elementos Kotlin no puede deducirlo.

## Cambiar una lista: `mutableListOf`

Una `List` **no se puede cambiar**: ni añadir, ni quitar, ni sustituir elementos. Ni siquiera tiene esas funciones:

```kotlin title="Fija.kt" falla
fun main() {
    val frutas = listOf("manzana")
    frutas.add("pera")
}
```

```salida
Fija.kt:3:12: error: unresolved reference 'add'.
```

Para una lista que cambia, créala con **`mutableListOf`**:

```kotlin title="Compra.kt"
fun main() {
    val compra = mutableListOf("leche", "pan")

    compra.add("huevos")
    compra.add(0, "café")
    compra[2] = "pan integral"

    println(compra)

    val quitado = compra.removeAt(1)
    println("Quité $quitado")
    println(compra)
}
```

```salida
[café, leche, pan integral, huevos]
Quité leche
[café, pan integral, huevos]
```

> [!nota] ¿`val` y aun así cambia?
>
> `val compra` significa que `compra` siempre será **la misma lista**: no puedes escribir `compra = otraLista`. Pero el contenido de esa lista sí puede cambiar, porque es mutable. Lo habitual en Kotlin es `val` + `mutableListOf`. (En Swift es distinto: allí un array con `let` no cambia nunca.)

| Escribes | Qué hace |
| --- | --- |
| `lista.add(x)` | Añade `x` al final. |
| `lista.add(i, x)` | Mete `x` en la posición `i` y empuja los demás hacia la derecha. |
| `lista[i] = x` | Cambia el elemento de la posición `i`. |
| `lista.removeAt(i)` | Quita el elemento de la posición `i` y te lo devuelve. |
| `lista.remove(x)` | Quita la primera aparición de `x` (devuelve `true` si estaba). |
| `lista.clear()` | Deja la lista vacía. |
| `lista += listOf(x, y)` | Añade varios al final. |

Después de añadir o quitar, los índices de los elementos que estaban detrás **cambian**: "pan" estaba en el 1, pasó al 2 tras insertar "café", y vuelve al 1 tras quitar "leche".

> [!nota] ¿Y `removeFirst()` y `removeLast()`?
>
> También existen, y en este curso (Android 15 en adelante) puedes usarlas: quitan el primero y el último. Aquí verás `removeAt(0)` y `removeAt(lista.lastIndex)`, que hacen lo mismo. Si un día trabajas en una app que también se instala en Android 14 o anteriores, quédate con `removeAt`: en esos teléfonos, `removeFirst()` y `removeLast()` pueden cerrar la app.

## Buscar en una lista

```kotlin title="Buscar.kt"
fun main() {
    val invitados = listOf("Ana", "Luis", "Sofía")

    println(invitados.contains("Luis"))
    println("Pedro" in invitados)
    println("Sofía está en la posición ${invitados.indexOf("Sofía")}.")
    println(invitados.indexOf("Pedro"))
}
```

```salida
true
false
Sofía está en la posición 2.
-1
```

`contains(x)` y `x in lista` son lo mismo. `indexOf` devuelve **-1** si el elemento no está (en Swift, en cambio, `firstIndex(of:)` devuelve un opcional).

> [!resumen] En resumen
>
> `listOf(…)` crea una `List` que no cambia; `mutableListOf(…)` una que sí. Los índices empiezan en 0 y llegan a `lastIndex`; un índice que no existe detiene el programa, mientras que `getOrNull`, `firstOrNull` y `lastOrNull` devuelven `null`. En las mutables: `add`, `add(i, x)`, `removeAt`, `remove`, `lista[i] = x`. `x in lista` dice si un valor está.

> [!ejercicio] Practica
>
> 1. Crea una lista con los días de la semana e imprime el primero, el último y el de en medio.
> 2. Empieza con una lista de compra vacía (`val compra = mutableListOf<String>()`), añade cuatro cosas, quita la segunda e imprime cuántas quedan.
> 3. Pregunta un nombre a la persona y dile si está en la lista de invitados.
> 4. Intenta leer `frutas[3]` en una lista de tres frutas y lee el error. Luego cámbialo por `getOrNull(3)`.

> [!nota] Esta lección en Swift
>
> [Listas de valores: arrays](/cursos/swift/fundamentos/listas.html): los arrays de Swift, `let` y `var`.
