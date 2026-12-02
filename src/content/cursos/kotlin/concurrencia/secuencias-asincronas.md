---
titulo: "Valores que llegan poco a poco: Flow"
resumen: "Recibir una serie de valores a lo largo del tiempo con `Flow`: crear uno con `flow { emit() }`, recogerlo con `collect`, por qué un flujo es frío, cortarlo con `take` y transformarlo con `filter` y `map`."
minutos: 14
orden: 10
---

Hasta ahora, cada función `suspend` devolvía **un** resultado: una foto, un perfil. Pero muchas cosas no llegan de golpe, sino **poco a poco**:

- El progreso de una descarga: 0 %, 25 %, 50 %…
- La ubicación del teléfono mientras caminas.
- Los mensajes de un chat a medida que llegan.
- Los cambios en una base de datos, cada vez que alguien guarda algo.

Para esto las corrutinas tienen los **flujos** (`Flow`): como una lista, pero cuyos elementos llegan con el tiempo.

## Crear y recoger un flujo

```kotlin title="Progreso.kt"
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlin.time.Duration.Companion.milliseconds

fun progresoDeDescarga(): Flow<Int> = flow {
    for (porcentaje in 0..100 step 25) {
        delay(300.milliseconds)
        emit(porcentaje)
    }
}

suspend fun main() {
    progresoDeDescarga().collect { porcentaje ->
        println("Descargando… $porcentaje %")
    }
    println("¡Descarga completa!")
}
```

```salida
Descargando… 0 %
Descargando… 25 %
Descargando… 50 %
Descargando… 75 %
Descargando… 100 %
¡Descarga completa!
```

Cada línea aparece 0,3 segundos después de la anterior, a medida que llega. Vamos por partes:

- `Flow<Int>` es un flujo de enteros. `flow { … }` lo crea: dentro va el código que **produce** los valores, y puede llamar a funciones `suspend` como `delay`.
- **`emit(porcentaje)`** envía un valor. En ese momento, quien está recogiendo el flujo recibe uno más. (`0..100 step 25` lo viste en la lección de `for`: cuenta de 25 en 25.)
- El flujo termina cuando termina el bloque `flow { … }`.
- **`collect { … }`** recoge el flujo: ejecuta su lambda con cada valor que llega y espera (suspendiéndose) hasta que el flujo termina. Por eso "¡Descarga completa!" aparece al final.

Fíjate en que `progresoDeDescarga()` **no** es `suspend`: crear un flujo no hace nada todavía, como verás ahora.

## Los flujos son fríos

Un `Flow` es **frío**: el código de `flow { … }` no se ejecuta al crearlo, sino **cada vez que alguien lo recoge**, y para cada uno empieza desde el principio. Es como una receta: escribirla no cocina nada, y cada vez que alguien la sigue, prepara su propio plato.

```kotlin title="Frio.kt"
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.take
import kotlin.time.Duration.Companion.milliseconds

fun progresoDeDescarga(): Flow<Int> = flow {
    for (porcentaje in 0..100 step 25) {
        delay(300.milliseconds)
        println("  (envío $porcentaje)")
        emit(porcentaje)
    }
}

suspend fun main() {
    val progreso = progresoDeDescarga()
    println("Flujo creado: todavía no se ha enviado nada")

    progreso.take(2).collect { println("Primera vez: $it %") }
    progreso.take(2).collect { println("Segunda vez: $it %") }
}
```

```salida
Flujo creado: todavía no se ha enviado nada
  (envío 0)
Primera vez: 0 %
  (envío 25)
Primera vez: 25 %
  (envío 0)
Segunda vez: 0 %
  (envío 25)
Segunda vez: 25 %
```

- Hasta el primer `collect`, no se envía nada.
- La segunda vez, el flujo empieza otra vez desde 0: cada `collect` ejecuta su propia copia del bloque.
- **`take(2)`** se queda con los dos primeros valores y **corta** el flujo: en cuanto llegan, el productor se cancela. Por eso nunca aparece "(envío 50)": nadie lo iba a usar, así que no se hace.

## Transformar flujos

Los flujos tienen versiones de las funciones que ya conoces de las listas, como `filter`, `map` y `take`, más algunas que **recogen** el flujo y dan un resultado, como `toList()` o `first()`:

```kotlin title="Transformar.kt"
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.filter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.toList
import kotlin.time.Duration.Companion.milliseconds

fun progresoDeDescarga(): Flow<Int> = flow {
    for (porcentaje in 0..100 step 25) {
        delay(300.milliseconds)
        emit(porcentaje)
    }
}

suspend fun main() {
    progresoDeDescarga()
        .filter { it % 50 == 0 }
        .map { "Vamos por el $it %" }
        .collect { println(it) }

    println(progresoDeDescarga().toList())
    println("Primer valor por encima de 30: ${progresoDeDescarga().first { it > 30 }}")
}
```

```salida
Vamos por el 0 %
Vamos por el 50 %
Vamos por el 100 %
[0, 25, 50, 75, 100]
Primer valor por encima de 30: 50
```

- `filter` y `map` devuelven **otro flujo**, igual de frío: no hacen nada hasta el `collect`. Cada valor pasa por ellos justo cuando llega.
- `toList()` recoge el flujo entero y devuelve una lista. Es `suspend`: espera a que termine.
- `first { … }` recoge hasta encontrar el primer valor que cumpla la condición, y entonces **corta** el flujo, como `take`.

Las funciones que solo transforman (`filter`, `map`, `take`) se llaman **intermedias**; las que recogen y ponen el flujo en marcha (`collect`, `toList`, `first`), **terminales**. Sin una terminal, un flujo nunca hace nada.

## Dónde los encontrarás

En Android, los flujos están por todas partes. Room, la base de datos de Jetpack, puede devolver los resultados de una consulta como un `Flow` que emite una lista nueva cada vez que los datos cambian. DataStore, para guardar ajustes, también. Y los `ViewModel` exponen el estado de cada pantalla con un tipo especial de flujo, `StateFlow`, que Jetpack Compose recoge para redibujar la pantalla cuando cambia. Lo verás en el módulo de Jetpack Compose.

> [!nota] Diferencia con Swift
>
> En Swift esto se llama **secuencia asíncrona**, se crea con `AsyncStream` (enviando valores con `yield`) y se recorre con `for await`. Una diferencia importante: un `Flow` de Kotlin es frío y se puede recoger varias veces, empezando cada vez desde el principio; una `AsyncStream` de Swift empieza a producir al crearse y está pensada para **un solo** consumidor.

> [!resumen] En resumen
>
> Un `Flow<T>` entrega valores a lo largo del tiempo. `flow { … }` lo crea, y dentro `emit(valor)` envía cada uno. `collect { … }` lo recoge valor a valor y espera a que termine. Los flujos son fríos: no hacen nada hasta que alguien los recoge, y cada recogida empieza desde el principio. `filter`, `map` y `take` los transforman (intermedias); `collect`, `toList` y `first` los ponen en marcha (terminales). `take` y `first` cortan el flujo y cancelan al productor.

> [!ejercicio] Practica
>
> 1. Cambia `progresoDeDescarga` para que avance de 10 en 10. ¿Cuántas líneas se imprimen ahora en `Progreso.kt`?
> 2. En `Frio.kt`, cambia `take(2)` por `take(4)` en la segunda recogida. ¿Cuántos envíos hace el flujo en total?
> 3. Crea `fun cuentaAtras(desde: Int): Flow<Int>` que emita un número por segundo hasta llegar a 0, y recógela imprimiendo "¡Despegue!" al final.
> 4. Crea un flujo de mensajes de chat (`Flow<String>`) que emita tres mensajes con esperas distintas, y usa `map` para añadir a cada uno su número de orden.

> [!nota] Esta lección en Swift
>
> [Valores que llegan poco a poco: AsyncStream](/cursos/swift/concurrencia/secuencias-asincronas.html): en Swift, con `AsyncStream`, `yield` y `for await`.
