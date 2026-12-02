---
titulo: "Manejar errores: excepciones"
resumen: "Funciones que avisan de que algo salió mal lanzando excepciones con `throw`, `require` y `check`, atraparlas con `try`/`catch`, distinguir cada una y usar `try` como expresión."
minutos: 14
orden: 29
---

Con los anulables, una función puede decir "no hay resultado". Pero a veces eso se queda corto: si un retiro de dinero falla, quieres saber **por qué**. ¿La cantidad era negativa? ¿No había saldo suficiente? Para eso existen las **excepciones**: una función puede **lanzar** una excepción que explica qué pasó, y quien la llama puede **atraparla** y decidir qué hacer.

Ya has visto unas cuantas sin buscarlas: `NumberFormatException` con `"hola".toInt()`, `IndexOutOfBoundsException` con un índice que no existía. Ahora vas a lanzar las tuyas.

## Lanzar una excepción: `throw`

```kotlin
fun retirar(cantidad: Int, saldo: Int): Int {
    if (cantidad <= 0) {
        throw IllegalArgumentException("La cantidad debe ser mayor que cero.")
    }
    if (cantidad > saldo) {
        throw IllegalStateException("Saldo insuficiente.")
    }
    return saldo - cantidad
}
```

`throw`, igual que `return`, **termina la función** en ese momento. La diferencia es que, en vez de entregar un resultado, entrega una excepción. Cada excepción lleva un **mensaje** que explica qué pasó.

Kotlin trae muchos tipos de excepción. Dos se usan a todas horas:

| Excepción | Significa |
| --- | --- |
| `IllegalArgumentException` | Te pasaron un dato que no vale (una cantidad negativa, un texto vacío). |
| `IllegalStateException` | Los datos valen, pero la situación no lo permite (no hay saldo, la partida ya terminó). |

## Atajos: `require` y `check`

Comprobar algo y lanzar una de esas dos excepciones es tan habitual que Kotlin tiene funciones para hacerlo en una línea:

```kotlin
fun retirar(cantidad: Int, saldo: Int): Int {
    require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
    check(cantidad <= saldo) { "Saldo insuficiente." }
    return saldo - cantidad
}
```

- `require(condición) { mensaje }`: si la condición es falsa, lanza `IllegalArgumentException` con ese mensaje.
- `check(condición) { mensaje }`: lo mismo con `IllegalStateException`.

El mensaje va en una lambda: así solo se construye si de verdad hace falta. Es la forma idiomática en Kotlin, y la que usaremos.

## Si nadie la atrapa

Si llamas a `retirar(900, 500)` sin más, la excepción sube hasta `main` y el programa se detiene:

```salida
Exception in thread "main" java.lang.IllegalStateException: Saldo insuficiente.
	at CajeroKt.retirar(Cajero.kt:3)
	at CajeroKt.main(Cajero.kt:8)
```

Arriba, el tipo y el mensaje; debajo, el camino que siguió: se lanzó en la línea 3, dentro de `retirar`, que fue llamada desde la línea 8, en `main`.

> [!aviso] Kotlin no te obliga a atraparlas
>
> En Swift, el compilador no te deja llamar a una función que puede fallar sin `try`. Kotlin no te avisa: puedes llamar a `retirar` como si nada, y te enterarás cuando el programa se detenga. Por eso es buena costumbre indicarlo en el nombre o en un comentario, y leer la documentación de las funciones que usas.

## Atrapar la excepción: `try` y `catch`

Pon la llamada dentro de un bloque **`try`** ("intenta"), seguido de uno o varios **`catch`** ("atrapa") que dicen qué hacer con cada tipo de excepción:

```kotlin title="Cajero.kt"
fun retirar(cantidad: Int, saldo: Int): Int {
    require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
    check(cantidad <= saldo) { "Saldo insuficiente." }
    return saldo - cantidad
}

fun main() {
    val saldo = 500

    for (cantidad in listOf(200, 900, -50)) {
        try {
            val nuevoSaldo = retirar(cantidad, saldo)
            println("Retiraste $cantidad. Te quedan $nuevoSaldo.")
        } catch (e: IllegalStateException) {
            println("No tienes saldo para retirar $cantidad.")
        } catch (e: IllegalArgumentException) {
            println("$cantidad no es una cantidad válida: ${e.message}")
        }
    }
}
```

```salida
Retiraste 200. Te quedan 300.
No tienes saldo para retirar 900.
-50 no es una cantidad válida: La cantidad debe ser mayor que cero.
```

Cómo funciona:

1. Se ejecuta el bloque `try`. Si `retirar` sale bien, se sigue con la línea siguiente.
2. Si lanza una excepción, el resto del `try` **se salta** (fíjate en que no se imprime "Retiraste…") y Kotlin busca el primer `catch` cuyo tipo coincida.
3. Dentro del `catch`, `e` es la excepción atrapada; `e.message` es su mensaje (un `String?`).

> [!nota] Atrapa solo lo que esperas
>
> Existe `catch (e: Exception)`, que atrapa prácticamente todo. Úsalo con cuidado: si atrapas todo, también escondes los errores de programación que deberías ver y arreglar. Atrapa los tipos concretos que sabes manejar.

## `try` como expresión

Como `if` y `when`, `try` puede dar un valor: el del bloque `try` si todo sale bien, o el del `catch` si no:

```kotlin title="TryValor.kt"
fun retirar(cantidad: Int, saldo: Int): Int {
    require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
    check(cantidad <= saldo) { "Saldo insuficiente." }
    return saldo - cantidad
}

fun main() {
    val saldo = 500
    val tras200 = try { retirar(200, saldo) } catch (e: IllegalStateException) { saldo }
    val tras900 = try { retirar(900, saldo) } catch (e: IllegalStateException) { saldo }

    println(tras200)
    println(tras900)
}
```

```salida
300
500
```

Es el equivalente del `try?` + `??` de Swift: "inténtalo, y si falla, usa este valor".

## ¿Anulable o excepción?

| Situación | Usa |
| --- | --- |
| Que no haya resultado es normal y no hace falta explicarlo ("ese producto no existe"). | Devolver un anulable. |
| Algo salió mal y quien llama necesita saber qué ("sin saldo", "sin conexión", "archivo dañado"). | Lanzar una excepción. |

La biblioteca de Kotlin suele ofrecer las dos versiones, como ya viste: `toInt()` lanza una excepción, `toIntOrNull()` devuelve `null`. Elige la que encaje con lo que vas a hacer.

> [!resumen] En resumen
>
> `throw IllegalArgumentException("mensaje")` lanza una excepción y termina la función; `require(…) { … }` y `check(…) { … }` lo hacen en una línea. Si nadie la atrapa, el programa se detiene, y Kotlin no te avisa de que puede pasar. `try { … } catch (e: Tipo) { … }` la atrapa; cada `catch` maneja un tipo, y `e.message` es su mensaje. `try` también puede dar un valor.

> [!ejercicio] Practica
>
> 1. Escribe `fun validar(contrasena: String)` que use `require` para exigir al menos 8 caracteres y al menos un número. Pista: `contrasena.any { it.isDigit() }`.
> 2. Pide una contraseña a la persona y responde con el mensaje de la excepción, o "Contraseña válida".
> 3. Llama a `validar` sin `try` con una contraseña corta y lee el error completo.
> 4. Con `try` como expresión, valida una lista de contraseñas y cuenta cuántas son válidas.

> [!nota] Esta lección en Swift
>
> [Manejar errores: throws, try y catch](/cursos/swift/fundamentos/manejar-errores.html): errores con `enum`, `do`/`catch` y `try?`.
