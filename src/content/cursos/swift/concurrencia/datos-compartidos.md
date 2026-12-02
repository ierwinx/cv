---
titulo: "Datos compartidos: actores y Sendable"
resumen: "Qué es una carrera de datos y por qué Swift 6 no te deja escribirla; dos soluciones: no compartir (cada tarea devuelve su parte) o proteger el dato con un `actor`. Y qué significa que un tipo sea `Sendable`."
minutos: 15
orden: 9
---

Hasta ahora, cada tarea trabajaba con sus propios datos: descargaba su foto y devolvía su resultado. Pero ¿qué pasa si varias tareas, a la vez, cambian **el mismo** dato? Por ejemplo, un contador de visitas de una web que reciben mil servidores al mismo tiempo. Aquí está uno de los errores más traicioneros de la programación, y una de las mayores ventajas de Swift 6.

## Una carrera de datos

`visitas += 1` parece una sola operación, pero el procesador la hace en tres pasos: **leer** el valor, **sumarle** uno y **escribir** el resultado. Si dos tareas lo hacen a la vez, puede pasar esto:

| Momento | Tarea A | Tarea B | `visitas` |
| --- | --- | --- | --- |
| 1 | Lee 41 | | 41 |
| 2 | | Lee 41 | 41 |
| 3 | Suma: 42 | Suma: 42 | 41 |
| 4 | Escribe 42 | | 42 |
| 5 | | Escribe 42 | 42 |

Dos visitas, pero el contador solo subió una. Se ha **perdido** una actualización. A esto se le llama **carrera de datos** (*data race*): dos tareas acceden al mismo dato a la vez y al menos una lo cambia. Lo peor es que no falla siempre: depende de cómo coincidan los tiempos, así que el programa puede funcionar bien en tus pruebas y fallar de vez en cuando en el teléfono de alguien. Son errores dificilísimos de encontrar.

## Swift 6 no te deja

Este código comparte un contador (una clase, así que todas las tareas ven el mismo objeto) entre mil tareas que lo cambian a la vez:

```swift title="carrera.swift" falla
final class Contador {
    var valor = 0
}

func contarVisitas() async -> Int {
    let contador = Contador()
    await withTaskGroup(of: Void.self) { grupo in
        for _ in 1...1000 {
            grupo.addTask {
                contador.valor += 1
            }
        }
    }
    return contador.valor
}
```

```salida
carrera.swift:9:19: error: passing closure as a 'sending' parameter risks causing data races between code in the current isolation context and concurrent execution of the closure [#RegionIsolation::SendingClosureRisksDataRace]
```

"Pasar el closure… puede provocar carreras de datos". Swift ha visto que cada tarea del grupo se lleva una referencia al **mismo** contador para cambiarlo a la vez, y no compila. En casi todos los lenguajes, este código compila y da resultados erróneos al ejecutarlo; en el modo Swift 6, la carrera de datos **es un error de compilación**. Es la "seguridad de la concurrencia" de la que hablaba la presentación del módulo, y la razón por la que ejecutas los archivos con `-swift-version 6`.

¿Cómo se arregla? Hay dos caminos.

## Solución 1: no compartir

La mejor forma de evitar los problemas de compartir es **no compartir**. Cada tarea cuenta **sus** visitas en una variable propia y devuelve el resultado; al final, se suman:

```swift title="sin-compartir.swift"
func contarVisitas() async -> Int {
    await withTaskGroup(of: Int.self) { grupo in
        for _ in 1...1000 {
            grupo.addTask {
                var visitas = 0
                for _ in 1...1000 {
                    visitas += 1
                }
                return visitas
            }
        }

        var total = 0
        for await visitas in grupo {
            total += visitas
        }
        return total
    }
}

print("Visitas: \(await contarVisitas())")
```

```salida
Visitas: 1000000
```

Cada tarea tiene su propio `visitas`, que nadie más toca. Solo el bucle `for await`, que recibe los resultados de uno en uno, suma al `total`. Es exactamente lo que hiciste en las lecciones de grupos y de `async let`: **las tareas devuelven resultados, no cambian cosas de fuera**. Siempre que puedas, diseña así.

## Solución 2: un actor

A veces el dato compartido es inevitable: un carrito de la compra al que se añaden productos desde varios sitios, una caché de imágenes ya descargadas. Para eso Swift tiene los **actores**.

Un `actor` se declara como una clase, pero con una garantía: **ejecuta su código de uno en uno**. Si mil tareas le piden a la vez que sume, las atiende en fila, como una ventanilla. Así, dos tareas nunca cambian sus datos al mismo tiempo.

```swift title="actor.swift"
actor Contador {
    private(set) var valor = 0

    func sumar() {
        valor += 1
    }
}

func contarVisitas() async -> Int {
    let contador = Contador()
    await withTaskGroup(of: Void.self) { grupo in
        for _ in 1...1000 {
            grupo.addTask {
                for _ in 1...1000 {
                    await contador.sumar()
                }
            }
        }
    }
    return await contador.valor
}

print("Visitas: \(await contarVisitas())")
```

```salida
Visitas: 1000000
```

- `actor Contador` en lugar de `class Contador`. Por dentro, todo igual: propiedades, métodos, `private(set)`.
- Desde fuera, cada acceso al actor lleva **`await`**: `await contador.sumar()`, `await contador.valor`. Si la ventanilla está ocupada con otra tarea, hay que esperar turno, y el `await` lo deja claro.
- Por dentro, en `sumar()`, no hace falta `await`: el código de un actor ya tiene su turno.
- Y desde fuera no se puede cambiar una propiedad directamente: `contador.valor = 5` da un error, *"actor-isolated property 'valor' can not be mutated from the main actor"*. Los cambios se hacen con métodos del actor.

¿Te suena? El **actor principal** de la lección anterior es justo eso: un actor, el que atiende la pantalla.

> [!consejo] ¿No compartir o actor?
>
> Prefiere no compartir: es más sencillo y más rápido, porque nadie hace cola. Usa un actor cuando de verdad varias partes del programa necesiten leer y cambiar el mismo estado a lo largo del tiempo.

## Sendable: lo que puede viajar entre tareas

¿Por qué Swift se quejó del `Contador` clase y no se queja de las fotos (`String`) que las tareas devolvían en lecciones anteriores? Porque Swift distingue los tipos que se pueden **enviar** de una tarea a otra sin peligro. Se llaman **`Sendable`**:

| Tipo | ¿`Sendable`? | Por qué |
| --- | --- | --- |
| `Int`, `String`, `Bool`, `Double`… | Sí | Son valores: cada tarea recibe su copia. |
| Structs y enums con propiedades `Sendable` | Sí, automáticamente | También se copian. |
| Arrays y diccionarios de cosas `Sendable` | Sí | Ídem. |
| Actores | Sí | Protegen sus datos con su fila. |
| Clases con propiedades `var` | No | Todas las tareas compartirían el mismo objeto y podrían cambiarlo a la vez. |

Aquí se ve por qué Swift prefiere los structs (lección de valor y referencia): como se **copian**, se pueden pasar entre tareas sin ningún riesgo. Cuando el compilador te diga que algo "no es `Sendable`", la solución casi siempre es una de estas tres: usar un struct en lugar de una clase, no compartir, o convertir la clase en actor.

> [!resumen] En resumen
>
> Una carrera de datos ocurre cuando varias tareas acceden a la vez al mismo dato y alguna lo cambia: se pierden actualizaciones, y solo de vez en cuando. En el modo Swift 6 es un error de compilación. Para evitarla, no compartas (cada tarea devuelve su resultado y se combinan al final) o protege el dato con un `actor`, que atiende de uno en uno y se usa desde fuera con `await`. Los tipos `Sendable` (valores, structs, enums, actores) se pueden pasar entre tareas sin peligro; las clases con `var`, no.

> [!ejercicio] Practica
>
> 1. Copia `carrera.swift`, cambia `final class Contador` por `actor Contador` y lee los errores nuevos. Arréglalos hasta que compile (pista: necesitas un método y algún `await`).
> 2. Crea un `actor Carrito` con un array privado de productos, un método `agregar(_ producto: String)` y una propiedad calculada `total` que diga cuántos hay. Añade 50 productos desde un grupo de tareas y muestra el total.
> 3. Reescribe el ejercicio 2 **sin** actor: que cada tarea devuelva su producto y el grupo los junte en un array.
> 4. ¿Cuáles de estos tipos son `Sendable`? `struct Punto { var x: Int; var y: Int }`, `class Jugador { var vidas = 3 }`, `enum Color { case rojo, verde }`, `[String: Int]`. Razónalo con la tabla.

> [!nota] Esta lección en Kotlin
>
> [Datos compartidos: Mutex](/cursos/kotlin/concurrencia/datos-compartidos.html): en Kotlin, la carrera de datos compila y falla al ejecutar; la evitarás sin compartir o con un `Mutex`.
