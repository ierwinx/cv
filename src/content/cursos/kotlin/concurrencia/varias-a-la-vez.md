---
titulo: "Varias cosas a la vez: async"
resumen: "Empezar varias operaciones a la vez con `async` dentro de `coroutineScope` y esperar sus resultados con `await()`: tres descargas en el tiempo de una, cargar datos de distinto tipo en paralelo y cuándo no conviene."
minutos: 13
orden: 3
---

Al final de la lección anterior, las tres fotos se descargaban **una detrás de otra**: tres segundos. Pero las descargas no dependen unas de otras; nada impide empezar las tres a la vez y esperar a que terminen. Como la persona que cocina: pone el agua, enciende el horno y saca la sartén, y luego espera a que todo esté listo.

## `async`: empieza ya, espera después

```kotlin title="ALaVez.kt"
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds
import kotlin.time.measureTime

suspend fun descargarFoto(numero: Int): String {
    delay(1.seconds)
    return "foto$numero.jpg"
}

suspend fun main() {
    val tiempo = measureTime {
        coroutineScope {
            val primera = async { descargarFoto(1) }
            val segunda = async { descargarFoto(2) }
            val tercera = async { descargarFoto(3) }

            val fotos = listOf(primera.await(), segunda.await(), tercera.await())
            println("Descargadas: $fotos")
        }
    }

    println("Tiempo: ${tiempo.inWholeSeconds} s")
}
```

```salida
Descargadas: [foto1.jpg, foto2.jpg, foto3.jpg]
Tiempo: 1 s
```

**Un segundo** en lugar de tres. Esto es lo que pasa:

1. `async { descargarFoto(1) }` lanza una **corrutina** nueva que empieza la descarga, y el código sigue de inmediato a la línea siguiente, **sin esperar**.
2. Lo mismo con la segunda y la tercera. En un instante, las tres descargas están en marcha **a la vez**.
3. `primera.await()` espera el resultado de la primera; `segunda.await()`, el de la segunda… Como empezaron juntas, terminan juntas: un segundo.

Una **corrutina** es un trabajo que se puede suspender: algo así como un hilo muy ligero. Puedes lanzar miles sin problema. `async` devuelve un `Deferred<String>` ("diferido"): una **promesa de valor**. El valor todavía no está, pero estará. Cuando lo necesitas, lo pides con `await()`. Si ya llegó, lo obtienes al instante; si no, el código se suspende hasta que llegue.

## `coroutineScope`: el lugar donde viven las corrutinas

`async` no se puede usar en cualquier parte: necesita un **ámbito de corrutinas** (*coroutine scope*), un lugar al que pertenezcan las corrutinas que lanzas. `coroutineScope { … }` crea uno, y tiene una regla de oro: **no termina hasta que terminan todas las corrutinas lanzadas dentro**. Así, ninguna se queda trabajando suelta por ahí.

Es una función `suspend`, así que solo se puede llamar desde código que se puede suspender, como nuestro `suspend fun main()`. Si intentas usar `async` fuera de un ámbito, Kotlin da un error largo que termina con una pista: *"Consider wrapping 'async' in 'coroutineScope { }'"*, es decir, "prueba a envolver `async` en `coroutineScope { }`".

## Datos de distinto tipo

`async` brilla cuando una pantalla necesita varios datos que vienen de sitios distintos. Por ejemplo, el perfil de una red social: el nombre, las publicaciones y el número de amigos, cada uno con su propia espera.

```kotlin title="Perfil.kt"
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds
import kotlin.time.measureTime

data class Perfil(val nombre: String, val publicaciones: List<String>, val amigos: Int)

suspend fun cargarNombre(): String {
    delay(1.seconds)
    return "Ana"
}

suspend fun cargarPublicaciones(): List<String> {
    delay(2.seconds)
    return listOf("¡Hola!", "Mi gato duerme", "Aprendiendo Kotlin")
}

suspend fun cargarAmigos(): Int {
    delay(1.seconds)
    return 128
}

suspend fun cargarPerfil(): Perfil = coroutineScope {
    val nombre = async { cargarNombre() }
    val publicaciones = async { cargarPublicaciones() }
    val amigos = async { cargarAmigos() }

    Perfil(nombre.await(), publicaciones.await(), amigos.await())
}

suspend fun main() {
    val tiempo = measureTime {
        val perfil = cargarPerfil()
        println("${perfil.nombre}: ${perfil.publicaciones.size} publicaciones, ${perfil.amigos} amigos")
    }

    println("Tiempo: ${tiempo.inWholeSeconds} s")
}
```

```salida
Ana: 3 publicaciones, 128 amigos
Tiempo: 2 s
```

- Una después de otra, las tres cargas tardarían 1 + 2 + 1 = **4 segundos**. A la vez, tardan lo que la **más lenta**: 2 segundos.
- Cada `async` tiene su tipo: `nombre` es un `Deferred<String>`; `publicaciones`, un `Deferred<List<String>>`; `amigos`, un `Deferred<Int>`. Al hacer `await()`, obtienes el `String`, la lista y el `Int`.
- `suspend fun cargarPerfil(): Perfil = coroutineScope { … }`: el ámbito **devuelve** lo que valga su última línea, el `Perfil`. Es la forma habitual de escribir una función que lanza varias cosas a la vez.

## Cuándo no sirve

`async` solo acelera las cosas cuando las operaciones son **independientes**. Si la segunda necesita el resultado de la primera, no queda más remedio que esperar:

```kotlin
val usuario = buscarUsuario("ana")
val fotos = cargarFotos(usuario)   // necesita el usuario: tiene que ir después
```

Y escribir un `async` por línea no sirve para un número de operaciones que no conoces al escribir el código, como "descargar todas las fotos del álbum", sean 3 o 300. Para eso hay una forma más cómoda, que verás más adelante en este módulo, en la lección de grupos de tareas.

> [!nota] Diferencia con Swift
>
> En Swift, esto se escribe `async let primera = descargarFoto(1)` y luego `await primera`, sin necesidad de abrir un ámbito: la propia función hace de ámbito.

> [!resumen] En resumen
>
> `async { … }` lanza una corrutina que empieza la operación y sigue sin esperar; devuelve un `Deferred`, y `await()` espera su resultado cuando hace falta. `async` solo se usa dentro de un ámbito, como `coroutineScope { … }`, que no termina hasta que terminan todas sus corrutinas. Varias operaciones independientes lanzadas a la vez tardan lo que la más lenta, no la suma.

> [!ejercicio] Practica
>
> 1. Añade una cuarta y una quinta foto a `ALaVez.kt`. ¿Cuánto tarda ahora? ¿Y con la versión una-detrás-de-otra de la lección anterior?
> 2. Cambia `cargarAmigos` para que tarde 3 segundos. Antes de ejecutarlo, predice el tiempo total. Comprueba si acertaste.
> 3. Añade a `Perfil` una propiedad `foto: String` que se cargue con una nueva función `cargarFotoDePerfil()` de 1 segundo, también con `async`. ¿Cambia el tiempo total?
> 4. Escribe una versión de `cargarPerfil` **sin** `async` (llamando a las tres funciones una tras otra) y compara los tiempos.

> [!nota] Esta lección en Swift
>
> [Varias cosas a la vez: async let](/cursos/swift/concurrencia/varias-a-la-vez.html): lo mismo en Swift, con `async let`.
