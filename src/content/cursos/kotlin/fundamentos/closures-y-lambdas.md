---
titulo: "Lambdas"
resumen: "Funciones sin nombre que se guardan en valores y se pasan a otras funciones: su sintaxis, el tipo `(Int) -> Int`, el atajo `it`, la lambda al final y por fin `?.let`."
minutos: 13
orden: 27
---

Hasta ahora, una función era algo que declarabas con `fun` y llamabas por su nombre. Pero en Kotlin una función también es **un valor**, como un número o un texto: se puede guardar en un `val`, pasar a otra función o devolver. A un trozo de código que se usa como valor, sin nombre, se le llama **lambda** (por la letra griega λ; en otros lenguajes, *closure*).

Esta lección es más abstracta que las anteriores. Tómala con calma: en la siguiente verás para qué sirve todo esto, y es de lo más útil que hay.

## Una lambda guardada en un valor

```kotlin title="Lambda.kt"
fun main() {
    val doble = { numero: Int -> numero * 2 }

    println(doble(21))
    println(doble(5))
}
```

```salida
42
10
```

Compárala con la función equivalente:

```kotlin
fun doble(numero: Int) = numero * 2
```

Las piezas son las mismas, en otro orden:

- Todo va entre llaves `{ }`.
- Primero los parámetros con su tipo: `numero: Int`.
- Luego una flecha **`->`**, que separa "lo que recibe" de "lo que hace".
- Después, el cuerpo. La **última expresión** del cuerpo es lo que devuelve la lambda; no se escribe `return`.

## El tipo de una función

Si `doble` es un valor, tiene un tipo. Es este:

```kotlin
(Int) -> Int
```

Se lee "una función que recibe un `Int` y devuelve un `Int`". Algunos ejemplos:

| Tipo | Significa |
| --- | --- |
| `(Int) -> Int` | Recibe un entero, devuelve un entero. |
| `(String, Int) -> String` | Recibe un texto y un entero, devuelve un texto. |
| `(Int) -> Boolean` | Recibe un entero y responde sí o no. |
| `() -> Unit` | No recibe nada ni devuelve nada. |

`Unit` es el tipo de "no devuelvo nada útil". Es lo que devuelven, sin decirlo, `main` o `println`.

## Pasar una función a otra función

Aquí está la gracia. Una función puede recibir **otra función** como parámetro, usando su tipo:

```kotlin title="Aplicar.kt"
fun aplicar(numeros: List<Int>, operacion: (Int) -> Int): List<Int> {
    val resultado = mutableListOf<Int>()
    for (numero in numeros) {
        resultado.add(operacion(numero))
    }
    return resultado
}

fun main() {
    val doble = { n: Int -> n * 2 }
    val cuadrado = { n: Int -> n * n }

    println(aplicar(listOf(1, 2, 3), doble))
    println(aplicar(listOf(1, 2, 3), cuadrado))
}
```

```salida
[2, 4, 6]
[1, 4, 9]
```

`aplicar` sabe recorrer una lista y construir otra, pero **no sabe qué hacer con cada número**: eso se lo dices tú al llamarla, pasándole una lambda. La misma función sirve para doblar, elevar al cuadrado o lo que se te ocurra.

## La lambda al final y `it`

Cuando el **último** parámetro de una función es una lambda, puedes sacarla de los paréntesis y escribirla detrás. Y si la lambda tiene **un solo parámetro**, no hace falta nombrarlo: se llama `it`. Todas estas llamadas hacen lo mismo:

```kotlin title="Atajos.kt"
fun aplicar(numeros: List<Int>, operacion: (Int) -> Int): List<Int> {
    val resultado = mutableListOf<Int>()
    for (numero in numeros) {
        resultado.add(operacion(numero))
    }
    return resultado
}

fun main() {
    println(aplicar(listOf(1, 2), { n: Int -> n * 10 }))
    println(aplicar(listOf(1, 2)) { n -> n * 10 })
    println(aplicar(listOf(1, 2)) { it * 10 })
}
```

```salida
[10, 20]
[10, 20]
[10, 20]
```

1. **Completa**, con tipos y dentro de los paréntesis.
2. **Al final y sin tipos**: Kotlin ya sabe, por la declaración de `aplicar`, que `n` es un `Int`.
3. **Con `it`**: el nombre implícito del único parámetro. Ideal para lambdas cortas.

Si escribes la forma 1, IntelliJ subraya la lambda y te propone sacarla de los paréntesis (<kbd>Alt</kbd> + <kbd>Intro</kbd>): en Kotlin, la lambda al final es la forma idiomática.

> [!consejo] ¿`it` o un nombre?
>
> `it` para lambdas de una línea donde el significado es evidente (`{ it * 10 }`). Un nombre (`{ precio -> … }`) en cuanto la lambda tiene más de una línea o hay lambdas dentro de lambdas, donde `it` se vuelve ambiguo.

## Ya las estabas usando

Ahora entiendes algo que llevas tiempo escribiendo:

```kotlin title="Repeat.kt"
fun main() {
    repeat(3) {
        println("¡Hip, hip, hurra! (vuelta $it)")
    }
}
```

```salida
¡Hip, hip, hurra! (vuelta 0)
¡Hip, hip, hurra! (vuelta 1)
¡Hip, hip, hurra! (vuelta 2)
```

`repeat` no es una instrucción del lenguaje como `for`: es una **función normal** cuyo último parámetro es una lambda de tipo `(Int) -> Unit`. Por eso la escribes detrás de los paréntesis, y por eso tiene `it` (el número de vuelta). Y por eso no admite `break`: dentro de una lambda no hay ningún bucle del que salir. Cuando en el módulo de Compose escribas `Button(onClick = { … }) { … }` o `Column { … }`, estarás usando exactamente esto.

## Por fin: `?.let`

En la lección de `null` te prometimos `?.let`. `let` es una función que existe en **todos** los valores y que ejecuta una lambda pasándole ese valor como `it`. Combinada con la llamada segura, se ejecuta **solo si no es `null`**:

```kotlin title="Let.kt"
fun main() {
    val apodo: String? = "Anita"
    val sinApodo: String? = null

    apodo?.let { println("Te llamaremos $it.") }
    sinApodo?.let { println("Te llamaremos $it.") }
    println("Fin")
}
```

```salida
Te llamaremos Anita.
Fin
```

Con `sinApodo`, el `?.` ve `null` y ni siquiera llama a `let`. Es una alternativa corta a `if (apodo != null) { … }`, muy usada para hacer **una** cosa con un valor que puede faltar.

> [!resumen] En resumen
>
> Una lambda es una función sin nombre que se usa como valor: `{ n: Int -> n * 2 }`. Su tipo se escribe `(Int) -> Int`, y `Unit` significa "no devuelve nada". Las funciones pueden recibir lambdas como parámetros. Si la lambda es el último parámetro, va detrás de los paréntesis, y si tiene un solo parámetro, se llama `it`. `repeat` es una de esas funciones. `valor?.let { … }` ejecuta la lambda solo si el valor no es `null`.

> [!ejercicio] Practica
>
> 1. Guarda en un `val` una lambda que reciba dos `Int` y devuelva el mayor. Llámala.
> 2. Escribe `fun filtrar(numeros: List<Int>, condicion: (Int) -> Boolean): List<Int>` que devuelva solo los números que cumplan la condición. Úsala con la lambda al final para quedarte con los pares y con los mayores de 10.
> 3. Escribe la misma llamada de tres formas: completa, al final sin tipos y con `it`.
> 4. Con `val telefono: String? = …`, imprime "Llamando al …" usando `?.let`. Pruébalo con `null`.

> [!nota] Esta lección en Swift
>
> [Closures](/cursos/swift/fundamentos/closures-y-lambdas.html): la misma idea en Swift, con `$0` y el closure al final.
