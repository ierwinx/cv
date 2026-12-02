---
titulo: "Salir antes de tiempo: return y ?:"
resumen: "Funciones que devuelven un anulable cuando no hay respuesta, `return` para salir antes y el patrón `?: return` para comprobar al principio lo que hace falta y seguir sin anidar."
minutos: 12
orden: 26
---

En el ejercicio anterior te quedó una pregunta: si una función busca la nota más alta de una lista **vacía**, ¿qué devuelve? No hay nota más alta. Esta lección responde a eso y te enseña a escribir funciones que comprueban primero y trabajan después.

## Funciones que pueden no tener respuesta

Cuando una función a veces no puede dar un resultado, la respuesta es la que ya conoces: que devuelva un **anulable**. Es lo que hacen `toIntOrNull()`, `firstOrNull()` o `maxOrNull()`.

```kotlin title="BuscarPrecio.kt"
fun precio(producto: String): Int? {
    if (producto == "café") {
        return 45
    }
    if (producto == "té") {
        return 30
    }
    return null
}

fun main() {
    println(precio("té") ?: 0)
    println(precio("chocolate") ?: 0)
}
```

```salida
30
0
```

`: Int?` avisa a quien la usa: "puede que no haya precio". Y Kotlin le obligará a manejar ese caso, como con cualquier anulable. (Fíjate en el nombre de las funciones de Kotlin: cuando devuelven `null`, suelen terminar en `OrNull`. Es buena idea seguir la convención en las tuyas.)

## `return` para salir

`return` termina la función en ese momento. En una función que no devuelve nada, un `return` a secas sirve para **salir antes**:

```kotlin title="Salir.kt"
fun saludar(nombre: String) {
    if (nombre.isEmpty()) {
        println("No me dijiste tu nombre.")
        return
    }
    println("¡Hola, $nombre!")
}

fun main() {
    saludar("")
    saludar("Ana")
}
```

```salida
No me dijiste tu nombre.
¡Hola, Ana!
```

Esto se llama **salida temprana**: compruebas al principio los casos problemáticos y sales; el resto de la función se queda limpio, sin estar metido dentro de un `if`.

## `?: return`: exige lo que necesitas

Aquí viene un truco muy de Kotlin. `return` se puede usar **a la derecha de `?:`**. Se lee: "dame este valor, y si es `null`, sal de la función":

```kotlin title="Validar.kt"
fun validarEdad(texto: String): Int? {
    val edad = texto.toIntOrNull() ?: return null
    if (edad !in 0..130) return null
    return edad
}

fun main() {
    println(validarEdad("31") ?: -1)
    println(validarEdad("treinta") ?: -1)
    println(validarEdad("200") ?: -1)
}
```

```salida
31
-1
-1
```

- `val edad = texto.toIntOrNull() ?: return null`: si el texto no es un número, la función termina devolviendo `null`. Si lo es, `edad` es un **`Int` normal** (no anulable) desde ahí hasta el final de la función.
- `edad !in 0..130` es "edad **no** está en el rango": `!in` es lo contrario de `in`.
- Un `if` con una sola instrucción puede escribirse en la misma línea y sin llaves: `if (…) return null`. Úsalo solo para estas salidas cortas.

Compara la misma función sin salida temprana:

```kotlin
fun validarEdad(texto: String): Int? {
    val edad = texto.toIntOrNull()
    if (edad != null) {
        if (edad in 0..130) {
            return edad
        }
    }
    return null
}
```

Funciona, pero el caso bueno queda enterrado dentro de dos niveles de llaves. Con salidas tempranas, los problemas se despachan arriba y el camino feliz queda a la izquierda, sin sangría. Con cinco comprobaciones, la diferencia es enorme.

> [!nota] Es el `guard` de Kotlin
>
> En Swift esto se escribe con `guard let edad = Int(texto) else { return nil }`. Kotlin no tiene `guard`, pero `?: return` y el *smart cast* después de un `if (x == null) return` consiguen lo mismo.

## Resolver el ejercicio: la nota más alta

```kotlin title="Extremos.kt"
fun extremos(notas: List<Int>): Pair<Int, Int>? {
    val menor = notas.minOrNull() ?: return null
    val mayor = notas.maxOrNull() ?: return null
    return Pair(menor, mayor)
}

fun main() {
    val resultado = extremos(listOf(8, 10, 6, 9))
    if (resultado != null) {
        println("De ${resultado.first} a ${resultado.second}")
    }

    if (extremos(emptyList()) == null) {
        println("No hay notas.")
    }
}
```

```salida
De 6 a 10
No hay notas.
```

La función devuelve un `Pair` **anulable**: `Pair<Int, Int>?`. Si la lista está vacía, `minOrNull()` da `null`, el `?: return null` sale y la función devuelve `null`. Quien la llama decide qué hacer.

## En un bucle: `?: continue`

Lo mismo funciona dentro de un bucle con `continue` (o `break`) para saltarse los elementos que no sirven:

```kotlin title="SaltarInvalidos.kt"
fun main() {
    val entradas = listOf("12", "abc", "7", "", "30")
    var suma = 0

    for (entrada in entradas) {
        val numero = entrada.toIntOrNull() ?: continue
        suma += numero
    }

    println(suma)
}
```

```salida
49
```

> [!resumen] En resumen
>
> Si una función puede no tener respuesta, que devuelva un anulable (`: Int?`) y `return null` cuando no la haya. `return` sale de la función en ese momento. `val x = algo ?: return null` saca el valor o sale de la función, y deja `x` como tipo normal para el resto. En un bucle, `?: continue` o `?: break`. `!in` comprueba que algo no está en un rango o colección.

> [!ejercicio] Practica
>
> 1. Escribe `fun dividirOrNull(a: Int, b: Int): Int?` que devuelva `null` si `b` es cero.
> 2. Escribe `fun iniciales(nombre: String, apellido: String): String?` que devuelva `null` si alguno está vacío y `"A. L."` si no. Pista: `nombre.firstOrNull() ?: return null`.
> 3. Pide a la persona su año de nacimiento, valídalo con una función que use dos salidas tempranas (que sea número y que esté entre 1900 y 2026) y muestra su edad o un error.
> 4. Reescribe un `if` anidado de alguna lección anterior con salidas tempranas.

> [!nota] Esta lección en Swift
>
> [Salir antes de tiempo: guard](/cursos/swift/fundamentos/salir-antes-de-tiempo.html): `guard let` y `guard … else`.
