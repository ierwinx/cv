---
titulo: "Proyecto: un gestor de descargas"
resumen: "Juntas todo el módulo en un programa: cinco descargas a la vez con `launch`, un tiempo límite que cancela la lenta, errores que no frenan a las demás, un `Mutex` que protege la cuenta compartida y resultados que se muestran en el hilo principal según llegan."
minutos: 22
orden: 11
---

Has llegado al final del módulo de concurrencia. Es momento de juntar todas las piezas en un programa: un **gestor de descargas**, como el que tiene cualquier app que baja fotos, música o documentos. Las descargas son simuladas, como en todo el módulo, pero la estructura es la de una app real: cuando en el módulo de datos y red cambies la simulación por descargas de verdad, el resto del programa seguirá igual.

No hay nada nuevo en esta lección. La novedad es ver cómo se combinan las piezas.

## Qué va a hacer

- Descargar **cinco archivos a la vez**. Cada archivo llega en partes de 100 KB, y cada parte tarda 0,2 segundos.
- Mostrar cada resultado **en cuanto termina**, numerado: `[1/5]`, `[2/5]`…
- Un archivo, `roto.jpg`, **falla** a mitad de camino. Su fallo no debe frenar a los demás.
- Otro, `lento.jpg`, es tan grande que superaría el **tiempo límite** de 1,5 segundos: hay que cancelarlo.
- Al final, un resumen: cuántos se completaron, cuánto tardó todo y cuántos KB se descargaron en total, contando también las partes de los que no terminaron.

## Planear: tres partes

Como en el proyecto del módulo anterior, el programa se divide en partes que no se mezclan:

1. **El modelo**: los datos. Qué es un archivo, qué puede fallar, qué resultado da cada descarga y las estadísticas compartidas.
2. **Las descargas**: el trabajo con corrutinas. Descargar, con tiempo límite, y convertir cualquier fallo en un resultado.
3. **La pantalla**: lanzar las descargas, mostrar los resultados según llegan y el resumen final.

## Pieza a pieza

**`Archivo`** es una `data class` inmutable con el nombre y el número de partes, así que se puede compartir entre corrutinas sin peligro (lección de datos compartidos). Su propiedad `fallaEnLaParte` solo sirve para la simulación: vale `null` salvo en `roto.jpg`, y como tiene valor por defecto, se puede omitir. `KB_POR_PARTE` es una constante de su `companion object` (lección de propiedades).

**`ServidorCaido`** es la excepción de la simulación, que hereda de `Exception` con su mensaje.

**`Resultado`** es una `sealed interface` con dos casos (lección de familias cerradas): cada descarga termina **siempre** en un resultado, completado o fallido, nunca en una excepción. Así, un fallo no cancela a las demás (lección de excepciones en corrutinas).

**`Estadisticas`** protege su contador con un **`Mutex`** (lección de datos compartidos): las cinco descargas suman sus KB **a la vez**, desde hilos distintos, así que hay que protegerlo. El contador tiene `private set`, para que nadie se salte el candado.

**`descargar`** es segura para el hilo principal (lección del hilo principal): ella misma pasa a `Dispatchers.IO` con `withContext`, como haría una biblioteca de red de verdad. Por eso las partes de las distintas descargas se suman desde hilos distintos, y el candado es necesario. Recorre las partes con `delay`, que se detiene en el acto si la corrutina se cancela (lección de cancelar), y en la parte indicada lanza `ServidorCaido`.

**`intentarDescarga`** pone el tiempo límite con `withTimeoutOrNull`, que devuelve `null` si se pasa, y convierte todo en un `Resultado`. Usa `try` como expresión y atrapa solo `ServidorCaido`, nunca `Exception`, para no tragarse la cancelación.

**`mostrar`** es la que "dibuja la pantalla", con un `when` sin `else` sobre la familia cerrada.

**`main`** simula el hilo principal con `runBlocking`, como en la lección del hilo principal. Lanza una corrutina por archivo con `map` y `launch` (lección de muchas corrutinas a la vez); cada una muestra su resultado **en cuanto termina**. Fíjate en que `numero` y `completados` se cambian desde las cinco corrutinas sin candado, y es correcto: todas corren en el hilo principal simulado, **de una en una**, y solo salen de él dentro de `descargar`. Al final, `joinAll()` espera a todas las corrutinas de la lista antes del resumen.

Para el tiempo, `inicio.elapsedNow()` da el tiempo transcurrido, e `inWholeMilliseconds / 100`, las décimas de segundo. Con `/ 10` y `% 10` se separan los segundos de las décimas, para escribirlos con coma.

## El programa completo

Crea un paquete `proyecto` en tu proyecto `Concurrencia` y, dentro, el archivo `Descargas.kt`:

```kotlin title="Descargas.kt"
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.joinAll
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TimeSource

// Modelo

data class Archivo(
    val nombre: String,
    val partes: Int,
    val fallaEnLaParte: Int? = null,   // solo para la simulación
) {
    companion object {
        const val KB_POR_PARTE = 100
    }
}

class ServidorCaido : Exception("el servidor no responde")

sealed interface Resultado {
    data class Completado(val nombre: String, val kb: Int) : Resultado
    data class Fallido(val nombre: String, val motivo: String) : Resultado
}

class Estadisticas {
    private val candado = Mutex()
    var kbDescargados = 0
        private set

    suspend fun sumar(kb: Int) {
        candado.withLock {
            kbDescargados += kb
        }
    }
}

// Descargas (simuladas)

suspend fun descargar(archivo: Archivo, estadisticas: Estadisticas): Int =
    withContext(Dispatchers.IO) {
        for (parte in 1..archivo.partes) {
            delay(200.milliseconds)
            if (parte == archivo.fallaEnLaParte) throw ServidorCaido()
            estadisticas.sumar(Archivo.KB_POR_PARTE)
        }
        archivo.partes * Archivo.KB_POR_PARTE
    }

suspend fun intentarDescarga(archivo: Archivo, estadisticas: Estadisticas): Resultado =
    try {
        val kb = withTimeoutOrNull(1500.milliseconds) {
            descargar(archivo, estadisticas)
        }
        if (kb != null) {
            Resultado.Completado(archivo.nombre, kb)
        } else {
            Resultado.Fallido(archivo.nombre, "tardó demasiado")
        }
    } catch (e: ServidorCaido) {
        Resultado.Fallido(archivo.nombre, "el servidor no responde")
    }

// Pantalla

fun mostrar(resultado: Resultado, numero: Int, total: Int) {
    when (resultado) {
        is Resultado.Completado ->
            println("[$numero/$total] ✅ ${resultado.nombre} (${resultado.kb} KB)")
        is Resultado.Fallido ->
            println("[$numero/$total] ❌ ${resultado.nombre}: ${resultado.motivo}")
    }
}

fun main() = runBlocking {
    val archivos = listOf(
        Archivo("playa.jpg", partes = 3),
        Archivo("montaña.jpg", partes = 5),
        Archivo("ciudad.jpg", partes = 2),
        Archivo("roto.jpg", partes = 6, fallaEnLaParte = 4),
        Archivo("lento.jpg", partes = 12),
    )

    val estadisticas = Estadisticas()
    val inicio = TimeSource.Monotonic.markNow()
    var numero = 0
    var completados = 0

    println("⬇️  Descargando ${archivos.size} archivos a la vez…")

    val descargas = archivos.map { archivo ->
        launch {
            val resultado = intentarDescarga(archivo, estadisticas)
            numero++
            if (resultado is Resultado.Completado) completados++
            mostrar(resultado, numero, archivos.size)
        }
    }
    descargas.joinAll()

    val decimas = inicio.elapsedNow().inWholeMilliseconds / 100

    println()
    println("Completados: $completados de ${archivos.size}")
    println("Tiempo: ${decimas / 10},${decimas % 10} s")
    println("Descargados: ${estadisticas.kbDescargados} KB")
}
```

```salida
⬇️  Descargando 5 archivos a la vez…
[1/5] ✅ ciudad.jpg (200 KB)
[2/5] ✅ playa.jpg (300 KB)
[3/5] ❌ roto.jpg: el servidor no responde
[4/5] ✅ montaña.jpg (500 KB)
[5/5] ❌ lento.jpg: tardó demasiado

Completados: 3 de 5
Tiempo: 1,5 s
Descargados: 2000 KB
```

Ejecútalo con el triángulo verde junto a `main`. Verás aparecer los resultados uno a uno, cada uno en su momento.

## Segundo a segundo

| Segundo | Qué pasa |
| --- | --- |
| 0,0 | Empiezan las cinco descargas a la vez. |
| 0,4 | `ciudad.jpg` (2 partes) termina: `[1/5]`. |
| 0,6 | `playa.jpg` (3 partes) termina: `[2/5]`. |
| 0,8 | `roto.jpg` falla al llegar a su parte 4: `[3/5]`. Las demás siguen como si nada. |
| 1,0 | `montaña.jpg` (5 partes) termina: `[4/5]`. |
| 1,5 | Se agota el tiempo de `lento.jpg`: se cancela su descarga, que llevaba 7 de sus 12 partes: `[5/5]`. |

Una por una, las cuatro primeras habrían tardado 0,4 + 0,6 + 0,8 + 1,0 = 2,8 segundos, más lo que se dejara esperar a la lenta. A la vez, todo termina en lo que dura el tiempo límite: **1,5 segundos**.

¿Y los 2000 KB? Las completadas suman 200 + 300 + 500 = 1000 KB. Pero `roto.jpg` llegó a bajar 3 partes (300 KB) antes de fallar, y `lento.jpg`, 7 partes (700 KB) antes de cancelarse. El `Mutex` ha permitido contarlo todo, parte a parte, sin perder ninguna suma.

## Repasa qué usaste

- **Funciones `suspend`**: `delay`, `withContext`.
- **Muchas corrutinas a la vez**: `map` + `launch`, y `joinAll()` para esperarlas.
- **Excepciones**: una excepción propia, `try` como expresión y un resultado que nunca falla para que una descarga no tumbe a las demás.
- **Cancelación**: `withTimeoutOrNull` y atrapar solo excepciones concretas.
- **Hilo principal**: `runBlocking` para simularlo, y una función segura para el hilo principal con `Dispatchers.IO`.
- **Datos compartidos**: un `Mutex` para el contador, y datos inmutables (`data class` con `val`) que viajan entre corrutinas.

> [!ejercicio] Retos
>
> 1. Añade un sexto archivo, `video.mp4`, de 7 partes. Antes de ejecutarlo, predice en qué posición aparece y si llega a tiempo.
> 2. Cambia el tiempo límite a 3 segundos. ¿Qué pasa con `lento.jpg`? ¿Cuántos KB se descargan en total ahora?
> 3. Añade al resumen cuántos KB se desperdiciaron en descargas que no terminaron (pista: suma los KB de los resultados completados y réstalos del total).
> 4. Simula el botón "Cancelar todo": guarda las corrutinas de `descargas`, espera un segundo y medio con `delay` y cancélalas todas. ¿Qué muestra la pantalla? ¿Por qué no aparece ningún motivo para las canceladas? (Pista: la cancelación no es una excepción que atrape `intentarDescarga`.)
> 5. Haz que `descargar` informe de su progreso: escribe una versión que devuelva un `Flow<Int>` con el porcentaje de cada parte (lección de flujos) y muestra el progreso de `montaña.jpg`.

> [!resumen] Fin del módulo
>
> Ya sabes escribir código concurrente en Kotlin: esperar sin bloquear con funciones `suspend`, hacer varias cosas a la vez con `async`, `launch` y ámbitos, manejar las excepciones y cancelar lo que sobra, elegir el hilo con los dispatchers para no congelar la pantalla, compartir datos de forma segura y recibir valores que llegan poco a poco con `Flow`. En el siguiente módulo empezarás a construir apps de verdad con **Jetpack Compose**, donde todo esto entra en juego en cada pantalla.

> [!nota] Esta lección en Swift
>
> [Proyecto: un gestor de descargas](/cursos/swift/concurrencia/proyecto-gestor-de-descargas.html): el mismo programa en Swift, con la misma salida.
