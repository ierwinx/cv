---
titulo: "break y continue"
resumen: "Salir de un bucle antes de tiempo con `break`, saltarse una vuelta con `continue` y el patrón `while (true)` con `break` para leer datos hasta que la persona diga basta."
minutos: 10
orden: 18
---

Un bucle normalmente da todas sus vueltas. Pero a veces, a mitad de camino, ya tienes lo que buscabas, o hay una vuelta concreta que quieres saltarte. Para eso existen dos instrucciones: `break` y `continue`.

## `break`: salir del bucle ya

`break` termina el bucle **en ese mismo instante**, aunque queden vueltas. El programa sigue con lo que haya después:

```kotlin title="Buscar.kt"
fun main() {
    for (n in 51..100) {
        if (n % 7 == 0) {
            println("El primer múltiplo de 7 mayor que 50 es $n.")
            break
        }
    }

    println("Búsqueda terminada.")
}
```

```salida
El primer múltiplo de 7 mayor que 50 es 56.
Búsqueda terminada.
```

Sin el `break`, el bucle seguiría y encontraría también 63, 70, 77… Con él, en cuanto encuentra el primero, deja de buscar. Es más correcto (solo querías uno) y más rápido (no da vueltas inútiles).

## `continue`: saltar a la siguiente vuelta

`continue` no termina el bucle: abandona **la vuelta actual** y pasa directamente a la siguiente:

```kotlin title="Impares.kt"
fun main() {
    for (n in 1..10) {
        if (n % 2 == 0) {
            continue
        }
        println(n)
    }
}
```

```salida
1
3
5
7
9
```

Cuando `n` es par, `continue` se salta el `println` y el bucle sigue con el siguiente número. Es útil para descartar casos al principio de la vuelta y dejar el resto del código sin anidar dentro de un `if`.

| Instrucción | Qué hace |
| --- | --- |
| `break` | Sale del bucle. No da más vueltas. |
| `continue` | Se salta lo que queda de esta vuelta y pasa a la siguiente. |

## `while (true)` con `break`

Un patrón muy habitual: un bucle que **en principio no termina nunca**, y un `break` dentro que decide cuándo salir. Viene muy bien para leer datos hasta que la persona diga basta:

```kotlin title="SumarHastaCero.kt"
fun main() {
    var total = 0

    while (true) {
        print("Número (0 para terminar): ")
        val texto = readlnOrNull()?.trim() ?: "0"

        if (texto == "0") {
            break
        }

        val numero = texto.toIntOrNull()
        if (numero != null) {
            total += numero
        } else {
            println("Eso no es un número, lo ignoro.")
        }
    }

    println("Total: $total")
}
```

<!-- entrada: 10\nhola\n5\n0 -->
```salida
Número (0 para terminar): 10
Número (0 para terminar): hola
Eso no es un número, lo ignoro.
Número (0 para terminar): 5
Número (0 para terminar): 0
Total: 15
```

`while (true)` es infinito a propósito: la condición siempre se cumple. La única salida es el `break`, y está justo donde se decide: cuando la persona escribe `0`. Fíjate otra vez en `?: "0"`: si no hay nada que leer, se comporta como si hubiera escrito 0, y así el bucle nunca se queda atrapado.

> [!consejo] No abuses
>
> `break` y `continue` son muy útiles, pero un bucle con cuatro `break` en sitios distintos es difícil de seguir. Si puedes expresar cuándo termina el bucle en su propia condición (`while (!acertado && intentos < 7)`), suele ser más claro. Reserva `while (true)` para cuando la decisión de salir está a mitad del bloque, como aquí.

> [!nota] `break` dentro de un `when`
>
> Si dentro de un bucle tienes un `when` y escribes `break` en una de sus ramas, sale **del bucle**: `when` no tiene `break` propio. (En Swift, en cambio, un `break` dentro de un `switch` sale solo del `switch`. Una diferencia a tener en cuenta si escribes en los dos lenguajes.)

> [!resumen] En resumen
>
> `break` sale del bucle en ese momento; `continue` se salta el resto de la vuelta actual y pasa a la siguiente. Los dos funcionan en `for`, `while` y `do-while`. `while (true) { … if (…) break … }` es el patrón para repetir hasta que algo que pasa a mitad del bloque decida parar.

> [!ejercicio] Practica
>
> 1. Busca el primer número entre 1 y 1000 que sea divisible a la vez entre 6, 8 y 15. Usa `break`.
> 2. Imprime los números del 1 al 30, pero sáltate los múltiplos de 3 con `continue`.
> 3. Pide palabras a la persona hasta que escriba `fin`, y al final di cuántas escribió y cuál fue la más larga.
> 4. Una contraseña con tres oportunidades: pídela con `while (true)` y sal con `break` si acierta o si se acaban los intentos.

> [!nota] Esta lección en Swift
>
> [break y continue](/cursos/swift/fundamentos/break-y-continue.html): las mismas instrucciones con la sintaxis de Swift.
