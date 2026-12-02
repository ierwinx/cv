---
titulo: "Cancelar corrutinas"
resumen: "Detener trabajo que ya no hace falta con `cancel()`: por qué la cancelación es cooperativa, comprobarla con `ensureActive()`, no tragarse la `CancellationException`, limpiar con `finally` y poner un tiempo límite con `withTimeout`."
minutos: 15
orden: 7
---

La persona pulsa "Descargar" y, a mitad de camino, se arrepiente y pulsa "Cancelar". O cierra la pantalla antes de que termine. O busca "gat", y antes de que lleguen los resultados ya escribió "gato", así que la primera búsqueda sobra. En todos esos casos hay trabajo en marcha cuyo resultado **ya no le importa a nadie**, y seguir con él solo gasta red y batería. Hay que **cancelarlo**.

## `cancel()`

Una corrutina se cancela con el método `cancel()` de su `Job`:

```kotlin title="Cancelar.kt"
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.seconds

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    return "foto$numero.jpg"
}

suspend fun main() {
    coroutineScope {
        val trabajo = launch {
            val foto = descargarFoto(3)
            println("Descargada: $foto")
        }

        delay(1.seconds)
        println("La persona pulsa «Cancelar»")
        trabajo.cancel()
        trabajo.join()
        println("¿Cancelada? ${trabajo.isCancelled}")
    }
}
```

```salida
La persona pulsa «Cancelar»
¿Cancelada? true
```

- La descarga iba a tardar 3 segundos. Al segundo 1, `trabajo.cancel()` la cancela, y "Descargada" nunca aparece.
- `delay` se da cuenta de la cancelación, deja de esperar y lanza una **`CancellationException`**. Esa excepción sube por `descargarFoto` y termina la corrutina. Es una excepción especial: no se considera un fallo, así que **no** cancela el ámbito ni a las demás corrutinas.
- `join()` espera a que la corrutina termine de cancelarse. Las dos cosas juntas son tan habituales que existe `cancelAndJoin()`.

Recuerda también lo que ya viste: cuando una corrutina de un ámbito falla, el ámbito cancela **solo** a las demás. Y en Android, `viewModelScope` y los demás ámbitos del sistema cancelan sus corrutinas cuando se cierra la pantalla. A `cancel()` lo necesitas cuando quieres cancelar algo tú, por ejemplo con un botón.

## La cancelación es cooperativa

Aquí viene lo importante: `cancel()` **no detiene** la corrutina a la fuerza. Solo le pone una marca: "te han cancelado". Es la corrutina la que tiene que mirar esa marca y decidir parar. A esto se le llama cancelación **cooperativa**.

`delay` coopera: mira la marca y para. Pero un cálculo que nunca se suspende no mira nada. En este ejemplo, `trabajarUnRato()` simula un cálculo que **ocupa el procesador** durante 0,4 segundos, sin esperar a nada:

```kotlin title="NoCoopera.kt"
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

fun trabajarUnRato() {
    val fin = TimeSource.Monotonic.markNow() + 400.milliseconds
    while (fin.hasNotPassedNow()) { }
}

suspend fun procesar(partes: Int) {
    for (parte in 1..partes) {
        trabajarUnRato()
        println("Parte $parte de $partes lista")
    }
}

suspend fun main() {
    coroutineScope {
        val trabajo = launch {
            procesar(5)
            println("Terminado")
        }

        delay(1.seconds)
        trabajo.cancelAndJoin()
        println("Fin")
    }
}
```

```salida
Parte 1 de 5 lista
Parte 2 de 5 lista
Parte 3 de 5 lista
Parte 4 de 5 lista
Parte 5 de 5 lista
Terminado
Fin
```

- `TimeSource.Monotonic.markNow() + 400.milliseconds` marca el instante que será dentro de 0,4 segundos, y el `while` vacío da vueltas sin parar hasta que pasa. Es una forma de simular trabajo pesado; en un programa real sería, por ejemplo, aplicar un filtro a una foto.
- La corrutina se canceló al segundo 1, ¡pero procesó las cinco partes igualmente! Nadie miró la marca.

Para cooperar, comprueba la cancelación en cada vuelta con **`ensureActive()`**, que lanza una `CancellationException` si la corrutina está cancelada:

```kotlin title="Coopera.kt"
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlin.time.TimeSource

fun trabajarUnRato() {
    val fin = TimeSource.Monotonic.markNow() + 400.milliseconds
    while (fin.hasNotPassedNow()) { }
}

suspend fun procesar(partes: Int) {
    for (parte in 1..partes) {
        currentCoroutineContext().ensureActive()
        trabajarUnRato()
        println("Parte $parte de $partes lista")
    }
}

suspend fun main() {
    coroutineScope {
        val trabajo = launch {
            procesar(5)
            println("Terminado")
        }

        delay(1.seconds)
        trabajo.cancelAndJoin()
        println("Fin")
    }
}
```

```salida
Parte 1 de 5 lista
Parte 2 de 5 lista
Parte 3 de 5 lista
Fin
```

- `currentCoroutineContext()` da el **contexto** de la corrutina que está ejecutando la función: entre otras cosas, su marca de cancelación. `ensureActive()` lanza la excepción si está marcada.
- La parte 3 empezó antes de la cancelación (al segundo 0,8) y terminó; al empezar la 4, la comprobación vio la marca y paró. "Terminado" no aparece.
- Si prefieres no lanzar una excepción, también puedes preguntar con **`isActive`**, que es un `Boolean`: `if (!currentCoroutineContext().isActive) break`.

> [!consejo] ¿Dónde comprobar?
>
> Al principio de cada vuelta de un bucle largo, y antes de empezar algo caro. No hace falta antes de cada llamada a funciones `suspend` de la biblioteca, como `delay`: ellas ya comprueban la cancelación por su cuenta.

## No te tragues la cancelación

En la lección anterior viste el aviso: no uses `catch (e: Exception)` dentro de una corrutina. Ahora puedes ver por qué:

```kotlin title="Traga.kt"
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds

suspend fun main() {
    coroutineScope {
        val trabajo = launch {
            repeat(4) { vuelta ->
                try {
                    delay(1.seconds)
                    println("Paso ${vuelta + 1}")
                } catch (e: Exception) {
                    println("Atrapada: ${e.message}")
                }
            }
        }

        delay(1500.milliseconds)
        trabajo.cancelAndJoin()
    }
}
```

```salida
Paso 1
Atrapada: StandaloneCoroutine was cancelled
Atrapada: StandaloneCoroutine was cancelled
Atrapada: StandaloneCoroutine was cancelled
```

La corrutina se canceló al segundo 1,5, pero siguió dando vueltas hasta el final: `catch (e: Exception)` atrapó cada `CancellationException` (que es una `Exception`) y la descartó, así que la corrutina nunca se enteró. (Las tres últimas líneas aparecen de golpe, porque `delay` ya no espera en una corrutina cancelada.)

La solución: atrapa solo **tus** excepciones, como `FotoNoEncontrada`. Y si de verdad necesitas atrapar cualquiera, deja pasar la de cancelación relanzándola:

```kotlin
try {
    // …
} catch (e: CancellationException) {
    throw e
} catch (e: Exception) {
    println("Error: ${e.message}")
}
```

El orden de los `catch` importa: Kotlin prueba el primero que encaje, así que el de `CancellationException` va antes que el general.

## Limpiar al salir: `finally`

A veces una operación tiene que **recoger** al terminar, salga bien, salga mal o se cancele: cerrar una conexión, borrar un archivo temporal, ocultar la rueda de "cargando". Para eso, un `try` puede llevar un bloque **`finally`**: su código se ejecuta **siempre** al salir del `try`, pase lo que pase.

```kotlin title="Finally.kt"
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.seconds

suspend fun descargarFoto(numero: Int): String {
    println("Abro la conexión de la foto $numero")
    try {
        delay(numero.seconds)
        return "foto$numero.jpg"
    } finally {
        println("Cierro la conexión de la foto $numero")
    }
}

suspend fun main() {
    coroutineScope {
        val trabajo = launch {
            println(descargarFoto(3))
        }

        delay(1.seconds)
        trabajo.cancelAndJoin()
        println("Cancelada")
    }
}
```

```salida
Abro la conexión de la foto 3
Cierro la conexión de la foto 3
Cancelada
```

`delay` lanzó la `CancellationException`, y antes de que saliera de la función se ejecutó el `finally`. Un `try` con `finally` no necesita ningún `catch`: no atrapa la excepción, solo garantiza la limpieza y la deja seguir.

## Un tiempo límite: `withTimeout`

Otro motivo para cancelar: que algo tarde **demasiado**. Si el servidor no responde en 2 segundos, mejor rendirse y avisar. Las corrutinas lo traen hecho:

```kotlin title="Limite.kt"
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.time.Duration.Companion.seconds

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    return "foto$numero.jpg"
}

suspend fun main() {
    for (numero in listOf(1, 5)) {
        val foto = withTimeoutOrNull(2.seconds) {
            descargarFoto(numero)
        }

        if (foto != null) {
            println("Descargada: $foto")
        } else {
            println("La foto $numero tardó demasiado")
        }
    }
}
```

```salida
Descargada: foto1.jpg
La foto 5 tardó demasiado
```

- `withTimeoutOrNull(2.seconds) { … }` ejecuta el bloque con un límite de 2 segundos. Si termina a tiempo, devuelve su resultado; si no, **cancela** el bloque y devuelve `null`.
- Existe también `withTimeout(2.seconds) { … }`, que en lugar de devolver `null` lanza una `TimeoutCancellationException`. Para la mayoría de casos, la versión `OrNull` es más cómoda.

> [!nota] Diferencia con Swift
>
> La cancelación funciona igual en los dos: es cooperativa, las funciones de espera la comprueban solas y lanzan un error especial que no hay que tragarse (en Swift, por ejemplo, con `try?`). Swift usa `defer` para limpiar en lugar de `finally`, y no trae una función de tiempo límite: allí se construye con un grupo de tareas que hace competir la operación con un temporizador.

> [!resumen] En resumen
>
> `trabajo.cancel()` cancela una corrutina, pero solo la marca: la cancelación es cooperativa. Las funciones de la biblioteca que se suspenden, como `delay`, la comprueban y lanzan `CancellationException`; en tus bucles largos, comprueba con `currentCoroutineContext().ensureActive()` o `isActive`. No te tragues esa excepción con `catch (e: Exception)`: atrapa las tuyas o relánzala. `finally` ejecuta código al salir de un `try`, también si se cancela. `withTimeoutOrNull` pone un tiempo límite y devuelve `null` si se pasa.

> [!ejercicio] Practica
>
> 1. En `Coopera.kt`, cambia la espera antes de cancelar a `1500.milliseconds`. ¿Cuántas partes se procesan ahora? Razónalo antes de ejecutarlo.
> 2. Cambia `Coopera.kt` para usar `if (!currentCoroutineContext().isActive) break` en lugar de `ensureActive()`. ¿Aparece ahora "Terminado"? ¿Por qué?
> 3. Arregla `Traga.kt` de las dos formas: atrapando solo una excepción concreta y relanzando la `CancellationException`.
> 4. Cambia `Limite.kt` para usar `withTimeout` en lugar de `withTimeoutOrNull`, atrapando la `TimeoutCancellationException`.

> [!nota] Esta lección en Swift
>
> [Cancelar tareas](/cursos/swift/concurrencia/cancelar-tareas.html): en Swift, con `cancel()`, `Task.checkCancellation()` y `defer`.
