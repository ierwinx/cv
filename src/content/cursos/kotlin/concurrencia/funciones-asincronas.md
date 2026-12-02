---
titulo: "Funciones suspend"
resumen: "Declarar funciones que pueden esperar sin bloquear con `suspend`, esperar con `delay` en lugar de `Thread.sleep`, escribir un `main` que es `suspend` y entender qué es un punto de suspensión."
minutos: 12
orden: 2
---

En la lección anterior, `Thread.sleep` dejaba el hilo **parado** durante la espera. Kotlin tiene una forma de esperar que no bloquea: las **funciones de suspensión**. Mientras una función de suspensión espera, el hilo queda libre para hacer otras cosas, como dibujar la pantalla.

## `suspend`: esta función puede esperar

Una función de suspensión se declara con la palabra **`suspend`** delante de `fun`:

```kotlin title="Suspension.kt"
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds

suspend fun descargarFoto(numero: Int): String {
    delay(1.seconds)
    return "foto$numero.jpg"
}

suspend fun main() {
    println("Empiezo a descargar")
    val foto = descargarFoto(1)
    println("Descargada: $foto")
}
```

```salida
Empiezo a descargar
Descargada: foto1.jpg
```

- `suspend` avisa: "esta función **puede tener que esperar** (suspenderse) antes de devolver su resultado".
- `delay(1.seconds)` espera un segundo **sin bloquear** el hilo. Es la versión de corrutinas de `Thread.sleep`, y viene de la biblioteca `kotlinx.coroutines` (de ahí su `import`). También acepta `500.milliseconds`.
- `1.seconds` es una **duración**, y se escribe así gracias a una propiedad de extensión sobre `Int` (como las que creaste en el módulo anterior). Necesita su propio `import`. IntelliJ añade los dos `import` solo si pulsas <kbd>Alt</kbd> + <kbd>Intro</kbd> sobre la palabra en rojo.
- `main` también es `suspend`. Así, el programa entero puede llamar a funciones de suspensión.

## No hay `await`: los puntos de suspensión

Fíjate en que la llamada `descargarFoto(1)` se escribe como cualquier otra: Kotlin **no** pide una palabra especial delante. Cada llamada a una función `suspend` es un **punto de suspensión**: un sitio donde la función puede **pausarse**. Cuando llega a una espera, no se queda ocupando el hilo: se suspende, deja el hilo libre para otro trabajo y, cuando llega lo que esperaba, continúa donde lo dejó. Para quien lee el código, todo parece ir en orden, de arriba abajo, como siempre.

Para que no pierdas de vista dónde puede haber una espera, **IntelliJ marca cada punto de suspensión** con un pequeño icono (una flecha con una onda) en el margen izquierdo, junto al número de línea. Búscalo en el ejemplo.

> [!nota] Diferencia con Swift
>
> En Swift, las funciones que pueden esperar se marcan con `async` y cada llamada lleva `await` delante, obligatorio. En Kotlin no hay `await` en las llamadas a funciones `suspend`: es el editor el que te las señala.

## Solo desde código que se puede suspender

Hay una regla importante: **una función `suspend` solo se puede llamar desde otra función `suspend`** (o desde una corrutina, que verás en dos lecciones). Desde una función normal, no se puede:

```kotlin title="DesdeNormal.kt" falla
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds

suspend fun descargarFoto(numero: Int): String {
    delay(1.seconds)
    return "foto$numero.jpg"
}

fun botonPulsado() {
    val foto = descargarFoto(1)
    println(foto)
}
```

```salida
DesdeNormal.kt:10:16: error: suspend function 'suspend fun descargarFoto(numero: Int): String' can only be called from a coroutine or another suspend function.
```

"La función de suspensión solo se puede llamar desde una corrutina o desde otra función de suspensión". Tiene sentido: una función normal no sabe suspenderse, así que no puede esperar sin bloquear. ¿Cómo se pasa entonces del mundo normal al de las corrutinas, por ejemplo cuando se pulsa un botón? Lanzando una **corrutina**, que verás en dos lecciones.

## Varias esperas seguidas

Con lo que sabes, descarga las tres fotos de la lección anterior:

```kotlin title="TresFotos.kt"
import kotlinx.coroutines.delay
import kotlin.time.Duration.Companion.seconds
import kotlin.time.measureTime

suspend fun descargarFoto(numero: Int): String {
    delay(1.seconds)
    return "foto$numero.jpg"
}

suspend fun main() {
    val tiempo = measureTime {
        for (numero in 1..3) {
            val foto = descargarFoto(numero)
            println("Descargada: $foto")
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

Siguen siendo **tres segundos**. ¿Entonces qué hemos ganado? Que durante esos tres segundos el hilo **no está bloqueado**: en una app, la pantalla seguiría respondiendo. Pero las fotos se siguen descargando **una detrás de otra**, porque cada llamada espera a que termine la anterior antes de empezar la siguiente. En la próxima lección harás que las tres se descarguen **a la vez**.

> [!resumen] En resumen
>
> Una función `suspend` puede esperar sin bloquear el hilo. Cada llamada a una es un punto de suspensión: ahí la función puede pausarse y dejar el hilo libre; IntelliJ los marca en el margen. Una función `suspend` solo se puede llamar desde otra `suspend` o desde una corrutina; `suspend fun main()` permite usarlas en todo el programa. `delay` espera sin bloquear; `Thread.sleep`, bloqueando. Varias llamadas seguidas se ejecutan una detrás de otra.

> [!ejercicio] Practica
>
> 1. Escribe `suspend fun prepararCafe(): String` que espere 2 segundos y devuelva `"☕ Café listo"`. Llámala y muestra el resultado.
> 2. Escribe `suspend fun descargarAlbum(): List<String>` que descargue las fotos 1 a 4 con un bucle y devuelva la lista. Mide cuánto tarda.
> 3. Cambia el tiempo de espera de `descargarFoto` a `500.milliseconds` (con su `import`). ¿Cuánto tarda ahora `TresFotos.kt`?
> 4. Busca en el margen de IntelliJ los iconos de punto de suspensión de `TresFotos.kt`. ¿En qué líneas aparecen? ¿Aparece en la línea de `println`?

> [!nota] Esta lección en Swift
>
> [Funciones asíncronas: async y await](/cursos/swift/concurrencia/funciones-asincronas.html): la misma idea en Swift, donde cada espera se marca con `await`.
