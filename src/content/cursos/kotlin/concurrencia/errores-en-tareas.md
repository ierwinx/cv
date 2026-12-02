---
titulo: "Excepciones en corrutinas"
resumen: "Lanzar y atrapar excepciones en funciones `suspend`; qué pasa cuando falla una de varias corrutinas de un ámbito (se cancelan las demás), dónde poner el `try`/`catch` para que funcione, cómo evitar que un fallo tumbe a las demás y qué pasa si una excepción se escapa de un `launch`."
minutos: 14
orden: 6
---

Las descargas de verdad fallan: no hay conexión, el servidor no responde, la foto ya no existe. En el módulo de Fundamentos aprendiste a lanzar y atrapar excepciones con `throw` y `try`/`catch`. Todo eso sigue valiendo en las funciones `suspend`, con algunas novedades cuando hay **varias corrutinas a la vez** y una de ellas falla.

## Excepciones en funciones `suspend`

Una función `suspend` lanza y propaga excepciones exactamente igual que una normal:

```kotlin title="FallaUna.kt"
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds

class FotoNoEncontrada(val numero: Int) : Exception("No se encontró la foto $numero")

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    if (numero == 2) throw FotoNoEncontrada(numero)
    return "foto$numero.jpg"
}

suspend fun main() {
    try {
        val foto = descargarFoto(1)
        println("Descargada: $foto")
        val otra = descargarFoto(2)
        println("Descargada: $otra")
    } catch (e: FotoNoEncontrada) {
        println(e.message)
    }
}
```

```salida
Descargada: foto1.jpg
No se encontró la foto 2
```

- En la simulación, la foto número 2 siempre falla, y cada foto tarda tantos segundos como su número.
- `FotoNoEncontrada` hereda de `Exception` y le pasa su mensaje, como `ErrorDeLista` en el proyecto del módulo anterior.
- El `try`/`catch` funciona igual que siempre: nada nuevo mientras las llamadas vayan una detrás de otra.

> [!aviso] Atrapa excepciones concretas
>
> Dentro de las corrutinas, evita `catch (e: Exception)`, que lo atrapa **todo**. Las corrutinas usan una excepción especial para cancelarse, y si la atrapas sin querer, la cancelación deja de funcionar. Lo verás en la próxima lección. Atrapa solo las tuyas, como `FotoNoEncontrada`.

## Cuando falla una de varias

Ahora lanza las tres fotos a la vez, una corrutina por foto, como en la lección anterior:

```kotlin title="VariasFallan.kt"
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.seconds
import kotlin.time.measureTime

class FotoNoEncontrada(val numero: Int) : Exception("No se encontró la foto $numero")

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    if (numero == 2) throw FotoNoEncontrada(numero)
    return "foto$numero.jpg"
}

suspend fun main() {
    val tiempo = measureTime {
        try {
            coroutineScope {
                for (numero in listOf(1, 2, 3)) {
                    launch {
                        println("Descargada: ${descargarFoto(numero)}")
                    }
                }
            }
        } catch (e: FotoNoEncontrada) {
            println(e.message)
        }
    }

    println("Tiempo: ${tiempo.inWholeSeconds} s")
}
```

```salida
Descargada: foto1.jpg
No se encontró la foto 2
Tiempo: 2 s
```

Esto es lo que pasa, segundo a segundo:

1. Al segundo 1 llega la foto 1, y se imprime.
2. Al segundo 2 falla la foto 2. La excepción sale de su corrutina y **sube al ámbito**.
3. El ámbito, al recibirla, **cancela** a todas sus demás corrutinas: la foto 3, que habría terminado al segundo 3, se abandona. Luego `coroutineScope` relanza la excepción, y el `catch` de fuera la atrapa. Por eso todo tarda **2 segundos**, no 3.

Es la regla de la concurrencia estructurada: si algo falla, no tiene sentido seguir gastando red y batería en un trabajo cuyo resultado ya no se va a usar. Con `map`, `async` y `awaitAll()` pasa lo mismo: si una falla, `awaitAll()` lanza su excepción y las demás se cancelan.

## Dónde poner el `try`

Aquí hay una trampa clásica. Parece lógico atrapar el error justo donde esperas el resultado, en el `await()`:

```kotlin title="Trampa.kt"
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds

class FotoNoEncontrada(val numero: Int) : Exception("No se encontró la foto $numero")

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    if (numero == 2) throw FotoNoEncontrada(numero)
    return "foto$numero.jpg"
}

suspend fun main() {
    try {
        coroutineScope {
            val foto = async { descargarFoto(2) }
            try {
                println(foto.await())
            } catch (e: FotoNoEncontrada) {
                println("Atrapada en el await")
            }
            println("Sigo dentro del ámbito")
        }
    } catch (e: FotoNoEncontrada) {
        println("Pero el ámbito también falla: ${e.message}")
    }
}
```

```salida
Atrapada en el await
Sigo dentro del ámbito
Pero el ámbito también falla: No se encontró la foto 2
```

¡La excepción aparece **dos veces**! El `catch` interior la atrapa en el `await()`, pero la corrutina de `async` ya había fallado, y una corrutina que falla **siempre** avisa a su ámbito, que se cancela y relanza la excepción al terminar. Sin el `try` de fuera, el programa se habría detenido con un error.

La regla práctica: pon el `try`/`catch` **alrededor del `coroutineScope`** (o de la función que lo usa, como `descargarAlbum()`), no alrededor de cada `await()`.

## Que un fallo no tumbe a las demás

A veces prefieres lo contrario: si una foto falla, que se muestren las demás. Entonces atrapa la excepción **dentro de cada corrutina**, antes de que llegue al ámbito, y devuelve `null` en lugar de fallar:

```kotlin title="CadaUna.kt"
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds

class FotoNoEncontrada(val numero: Int) : Exception("No se encontró la foto $numero")

suspend fun descargarFoto(numero: Int): String {
    delay(numero.seconds)
    if (numero == 2) throw FotoNoEncontrada(numero)
    return "foto$numero.jpg"
}

suspend fun descargarFotoOrNull(numero: Int): String? =
    try {
        descargarFoto(numero)
    } catch (e: FotoNoEncontrada) {
        null
    }

suspend fun main() {
    val fotos = coroutineScope {
        listOf(1, 2, 3)
            .map { numero -> async { descargarFotoOrNull(numero) } }
            .awaitAll()
            .filterNotNull()
    }

    println("Descargadas: $fotos")
}
```

```salida
Descargadas: [foto1.jpg, foto3.jpg]
```

- `descargarFotoOrNull` devuelve la foto, o `null` si falló, siguiendo la costumbre de Kotlin del sufijo `OrNull` (como `toIntOrNull()`). Usa `try` como expresión, que viste en Fundamentos.
- Como ninguna corrutina lanza excepciones, el ámbito nunca se cancela.
- `filterNotNull()` descarta los `null` y deja una `List<String>`.

## Si una excepción se escapa de un `launch`

En la acción de un botón lanzas una corrutina con `launch` y no la esperas. Si dentro se lanza una excepción que nadie atrapa, sube hasta el ámbito, y en Android eso **cierra la app** (un *crash*). Por eso, en esos casos, atrapa las excepciones **dentro** de la corrutina y avisa a la persona:

```kotlin
ambito.launch {
    try {
        val foto = descargarFoto(1)
        println("Descargada: $foto")
    } catch (e: FotoNoEncontrada) {
        println("No se pudo descargar: ${e.message}")   // en una app: mostrar un mensaje
    }
}
```

> [!nota] Diferencia con Swift
>
> La idea es la misma en los dos: si una de varias falla, se cancelan las demás, y para evitarlo se atrapa el error dentro de cada una. Pero un error que nadie atrapa se comporta al revés: en Swift, el de un `Task` que nadie espera **se pierde en silencio**; en Kotlin, el de un `launch` **cierra la app**. En los dos casos, la solución es atraparlo dentro.

> [!resumen] En resumen
>
> Las funciones `suspend` lanzan y propagan excepciones como las normales. Si una corrutina de un ámbito falla, el ámbito cancela a las demás y relanza la excepción: pon el `try`/`catch` alrededor del `coroutineScope`, no del `await()`, porque una corrutina que falla siempre avisa a su ámbito. Para que un fallo no tumbe a las demás, atrapa la excepción dentro de cada corrutina (por ejemplo, con una función `…OrNull`). En un `launch` que nadie espera, atrapa dentro: si la excepción se escapa, la app se cierra. Atrapa excepciones concretas, no `Exception`.

> [!ejercicio] Practica
>
> 1. En `FallaUna.kt`, cambia la segunda descarga por la foto 3. ¿Qué se imprime ahora?
> 2. En `VariasFallan.kt`, cambia la lista a `listOf(1, 3, 4, 2)`. Predice qué fotos llegan a imprimirse y cuánto tarda.
> 3. Modifica `CadaUna.kt` para que, además de las fotos descargadas, cuente cuántas fallaron y lo imprima: "1 foto no se pudo descargar".
> 4. En `Trampa.kt`, quita el `try`/`catch` de fuera y ejecútalo. Lee lo que aparece en la consola.

> [!nota] Esta lección en Swift
>
> [Errores en código asíncrono](/cursos/swift/concurrencia/errores-en-tareas.html): lo mismo en Swift, con `try await` y `withThrowingTaskGroup`.
