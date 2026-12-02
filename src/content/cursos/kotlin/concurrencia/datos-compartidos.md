---
titulo: "Datos compartidos: Mutex"
resumen: "Qué es una carrera de datos, verla perder actualizaciones en un programa real, y dos soluciones: no compartir (cada corrutina devuelve su parte) o proteger el dato con un `Mutex`. Y por qué los datos inmutables se comparten sin peligro."
minutos: 15
orden: 9
---

Hasta ahora, cada corrutina trabajaba con sus propios datos: descargaba su foto y devolvía su resultado. Pero ¿qué pasa si varias corrutinas, a la vez, cambian **el mismo** dato? Por ejemplo, un contador de visitas de una web que reciben mil servidores al mismo tiempo. Aquí está uno de los errores más traicioneros de la programación.

## Una carrera de datos

`visitas++` parece una sola operación, pero el procesador la hace en tres pasos: **leer** el valor, **sumarle** uno y **escribir** el resultado. Si dos corrutinas lo hacen a la vez, en hilos distintos, puede pasar esto:

| Momento | Corrutina A | Corrutina B | `visitas` |
| --- | --- | --- | --- |
| 1 | Lee 41 | | 41 |
| 2 | | Lee 41 | 41 |
| 3 | Suma: 42 | Suma: 42 | 41 |
| 4 | Escribe 42 | | 42 |
| 5 | | Escribe 42 | 42 |

Dos visitas, pero el contador solo subió una. Se ha **perdido** una actualización. A esto se le llama **carrera de datos** (*data race*): dos hilos acceden al mismo dato a la vez y al menos uno lo cambia. Lo peor es que no falla siempre: depende de cómo coincidan los tiempos, así que el programa puede funcionar bien en tus pruebas y fallar de vez en cuando en el teléfono de alguien.

## Verla en acción

Kotlin no te impide escribirla. Mil corrutinas, cada una suma mil visitas al mismo contador:

```kotlin title="Carrera.kt"
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch

suspend fun main() {
    var visitas = 0

    coroutineScope {
        repeat(1000) {
            launch(Dispatchers.Default) {
                repeat(1000) {
                    visitas++
                }
            }
        }
    }

    println("Esperaba 1000000 visitas y conté $visitas")
}
```

Ejecútalo varias veces. Cada vez sale un número **distinto**, y casi nunca el correcto:

```texto
Esperaba 1000000 visitas y conté 738253
Esperaba 1000000 visitas y conté 862000
Esperaba 1000000 visitas y conté 717735
```

- `launch(Dispatchers.Default)` lanza la corrutina en el dispatcher que elijas (lección anterior). Con `Default`, las mil corrutinas se reparten entre varios hilos que trabajan **de verdad a la vez**.
- Compila sin una queja, y falla al ejecutar. Por eso estos errores son tan peligrosos.

> [!nota] Diferencia con Swift
>
> En el modo Swift 6, este mismo programa **no compila**: el compilador detecta que varias tareas cambian el mismo dato y lo convierte en un error. En Kotlin, evitar las carreras de datos es responsabilidad tuya, con las técnicas de esta lección.

## Solución 1: no compartir

La mejor forma de evitar los problemas de compartir es **no compartir**. Cada corrutina cuenta **sus** visitas en una variable propia y devuelve el resultado; al final, se suman:

```kotlin title="SinCompartir.kt"
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope

suspend fun contarVisitas(): Int = coroutineScope {
    (1..1000)
        .map {
            async(Dispatchers.Default) {
                var visitas = 0
                repeat(1000) {
                    visitas++
                }
                visitas
            }
        }
        .awaitAll()
        .sum()
}

suspend fun main() {
    println("Visitas: ${contarVisitas()}")
}
```

```salida
Visitas: 1000000
```

Cada corrutina tiene su propio `visitas`, que nadie más toca, y lo devuelve como última línea del bloque. `awaitAll()` junta los mil resultados y `sum()` los suma. Es exactamente lo que hiciste en las lecciones anteriores: **las corrutinas devuelven resultados, no cambian cosas de fuera**. Siempre que puedas, diseña así.

## Solución 2: un `Mutex`

A veces el dato compartido es inevitable: un carrito de la compra al que se añaden productos desde varios sitios, una caché de imágenes ya descargadas. Para eso las corrutinas tienen el **`Mutex`** (de *mutual exclusion*, "exclusión mutua"): un candado que solo una corrutina puede tener a la vez.

```kotlin title="ConMutex.kt"
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

class Contador {
    private val candado = Mutex()
    var valor = 0
        private set

    suspend fun sumar() {
        candado.withLock {
            valor++
        }
    }
}

suspend fun main() {
    val contador = Contador()

    coroutineScope {
        repeat(1000) {
            launch(Dispatchers.Default) {
                repeat(1000) {
                    contador.sumar()
                }
            }
        }
    }

    println("Visitas: ${contador.valor}")
}
```

```salida
Visitas: 1000000
```

- `candado.withLock { … }` toma el candado, ejecuta el bloque y lo suelta. Si otra corrutina lo tiene, **se suspende** (sin bloquear el hilo) hasta que quede libre. Así, dos corrutinas nunca están dentro del bloque a la vez, y la suma nunca se pierde.
- El candado es privado y solo se usa dentro de `Contador`, con `private set` en `valor` (lección de visibilidad): desde fuera, la única forma de cambiar el contador es `sumar()`, que siempre usa el candado. Si dejaras `valor` público, alguien podría saltarse el candado.
- `sumar()` es `suspend`, porque esperar el candado puede suspender.

> [!consejo] ¿No compartir o `Mutex`?
>
> Prefiere no compartir: es más sencillo y más rápido, porque nadie hace cola. Usa un `Mutex` cuando de verdad varias partes del programa necesiten leer y cambiar el mismo estado a lo largo del tiempo, y encierra siempre el dato y su candado en una clase.

## Lo inmutable se comparte sin peligro

Las carreras de datos necesitan que alguien **cambie** el dato. Si nadie puede cambiarlo, no hay carrera. Por eso los datos **inmutables** se pueden compartir entre corrutinas con total tranquilidad:

- Un `val` de tipo `Int`, `String` o `Boolean`.
- Una `data class` con todas sus propiedades `val`, como la `Tarea` inmutable del proyecto del módulo anterior. Para "cambiarla", se crea una copia con `copy()`, que no afecta a nadie más.
- Una `List` (de solo lectura) que nadie modifica.

Esta es una razón de peso para preferir datos inmutables en Kotlin: además de más fáciles de entender, son seguros en concurrencia.

> [!resumen] En resumen
>
> Una carrera de datos ocurre cuando varias corrutinas acceden a la vez al mismo dato y alguna lo cambia: se pierden actualizaciones, y no siempre igual. Kotlin no lo detecta al compilar. Para evitarla, no compartas (cada corrutina devuelve su resultado y se combinan al final) o protege el dato con un `Mutex` y `withLock`, encerrado en una clase. Los datos inmutables (`val`, `data class` con `val`, `List`) se comparten sin peligro.

> [!ejercicio] Practica
>
> 1. Ejecuta `Carrera.kt` cinco veces y apunta los resultados. Luego quita `Dispatchers.Default` (deja `launch { … }`) y vuelve a probar. ¿Cambia algo? (Pista: con `suspend fun main`, sin dispatcher, Kotlin usa `Default` igualmente.)
> 2. Crea una clase `Carrito` con una lista privada de productos, un `Mutex`, un método `suspend fun agregar(producto: String)` y una propiedad `total` con el número de productos. Añade 50 productos desde 50 corrutinas en `Dispatchers.Default` y muestra el total.
> 3. Reescribe el ejercicio 2 **sin** `Mutex`: que cada corrutina devuelva su producto con `async` y se junten con `awaitAll()`.
> 4. ¿Cuáles de estos se pueden compartir entre corrutinas sin protección? `val nombre = "Ana"`, `var puntos = 0`, `data class Punto(val x: Int, val y: Int)`, `mutableListOf<String>()`. Razónalo.

> [!nota] Esta lección en Swift
>
> [Datos compartidos: actores y Sendable](/cursos/swift/concurrencia/datos-compartidos.html): en Swift 6, la carrera de datos no compila, y el dato compartido se protege con un `actor`.
