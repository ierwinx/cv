---
titulo: "Muchas corrutinas a la vez"
resumen: "Lanzar a la vez un número de operaciones que no conoces al escribir el código: una corrutina por elemento con `launch` en un bucle, o con `map`, `async` y `awaitAll()` para juntar los resultados en su orden original."
minutos: 12
orden: 5
---

Escribir un `async` por línea es perfecto cuando sabes cuántas cosas vas a lanzar: tres fotos, un perfil con tres datos. Pero ¿y si tienes que descargar **todas** las fotos de un álbum, sean 3 o 300? No puedes escribir 300 líneas. Como las corrutinas se lanzan con funciones normales (`launch`, `async`), la solución es la de siempre: un **bucle**, o una función de colecciones.

## Una corrutina por elemento

En este ejemplo, la foto número 1 tarda un segundo; la 2, dos segundos; y la 3, tres. Así verás en qué orden terminan:

```kotlin title="Grupo.kt"
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.seconds
import kotlin.time.measureTime

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    return "foto$numero.jpg"
}

suspend fun main() {
    val album = listOf(3, 1, 2)

    val tiempo = measureTime {
        coroutineScope {
            for (numero in album) {
                launch {
                    val foto = descargarFoto(numero)
                    println("Descargada: $foto")
                }
            }
        }
    }

    println("Tiempo: ${tiempo.inWholeSeconds} s")
}
```

```salida
Descargada: foto1.jpg
Descargada: foto2.jpg
Descargada: foto3.jpg
Tiempo: 3 s
```

- El `for` lanza una corrutina por cada foto del álbum, sean las que sean. Cada `launch` empieza al momento y el bucle sigue sin esperar.
- `numero.seconds` convierte un `Int` en una duración: la foto 3 espera 3 segundos.
- `coroutineScope` espera a todas: el grupo tarda lo que la más lenta, **3 segundos**, no 1 + 2 + 3 = 6.

Fíjate en el orden de la salida: el álbum era `[3, 1, 2]`, pero cada corrutina imprime su foto **en cuanto termina**, así que salen en el orden de llegada: primero la 1, que es la más rápida. Muy útil: puedes mostrar cada foto en cuanto llega, sin esperar a las lentas.

## Juntar los resultados: `awaitAll()`

Si lo que quieres es una **lista** con todos los resultados, combina `map` (del módulo de Fundamentos) con `async`:

```kotlin title="Juntar.kt"
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    return "foto$numero.jpg"
}

suspend fun descargarAlbum(album: List<Int>): List<String> = coroutineScope {
    album
        .map { numero -> async { descargarFoto(numero) } }
        .awaitAll()
}

suspend fun main() {
    println(descargarAlbum(listOf(3, 1, 2)))
}
```

```salida
[foto3.jpg, foto1.jpg, foto2.jpg]
```

Vamos por partes:

- `album.map { numero -> async { descargarFoto(numero) } }` transforma cada número en una corrutina que lo descarga. El resultado es una `List<Deferred<String>>`: una lista de promesas, todas ya en marcha.
- `.awaitAll()` espera a que terminen todas y devuelve la lista de resultados: una `List<String>`.
- Los resultados salen **en el orden original** del álbum (`foto3`, `foto1`, `foto2`), aunque terminen en otro orden: cada posición de la lista guarda su propia promesa.

Es la forma más habitual de hacer "lo mismo con muchos elementos, a la vez" en Kotlin: tres líneas y el orden garantizado.

> [!nota] Diferencia con Swift
>
> En Swift esto se hace con un **grupo de tareas** (`withTaskGroup`), que entrega los resultados en el orden en que **terminan**; para conservar el orden original hay que guardar la posición de cada uno. En Kotlin, `awaitAll()` ya los devuelve en orden, y si quieres el orden de llegada, usas `launch` como en el primer ejemplo.

> [!consejo] ¿Una a una o todas juntas?
>
> Pocas operaciones fijas, cada una de su tipo (nombre, publicaciones, amigos): un `async` por línea. Muchas operaciones iguales, en número variable (todas las fotos, todos los archivos): `map` + `async` + `awaitAll()`.

> [!resumen] En resumen
>
> Para lanzar un número variable de operaciones a la vez, lanza una corrutina por elemento, con `launch` en un bucle (cada una actúa en cuanto termina) o con `map { async { … } }` y `awaitAll()` (que devuelve todos los resultados en el orden original). Todo dentro de un `coroutineScope`, que espera a todas: el conjunto tarda lo que la más lenta.

> [!ejercicio] Practica
>
> 1. Cambia el álbum de `Grupo.kt` a `listOf(4, 2, 3, 1)`. Predice el orden de la salida y el tiempo total antes de ejecutarlo.
> 2. Escribe `suspend fun tamanos(archivos: List<String>): Map<String, Int>` que "mida" a la vez cada archivo (espera 1 segundo y devuelve `nombre.length * 100`) y devuelva un mapa nombre → tamaño. Pista: haz que cada `async` devuelva un `Pair` y usa `toMap()`.
> 3. Descarga las fotos del 1 al 10 (`(1..10).map { … }`) con una espera de `500.milliseconds` cada una. ¿Cuánto tarda? ¿Y si fueran 100?
> 4. Modifica `Grupo.kt` para que cada corrutina imprima también cuánto tardó su foto.

> [!nota] Esta lección en Swift
>
> [Grupos de tareas](/cursos/swift/concurrencia/grupos-de-tareas.html): en Swift, con `withTaskGroup` y `for await`.
