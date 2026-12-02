---
titulo: "Valores que llegan poco a poco: AsyncStream"
resumen: "Recibir una serie de valores a lo largo del tiempo con `for await`: crear tu propia secuencia asíncrona con `AsyncStream`, enviar valores con `yield`, terminarla con `finish`, detener al productor cuando nadie escucha y transformarla con `filter`, `map` y `prefix`."
minutos: 14
orden: 10
---

Hasta ahora, cada función asíncrona devolvía **un** resultado: una foto, un perfil. Pero muchas cosas no llegan de golpe, sino **poco a poco**:

- El progreso de una descarga: 0 %, 25 %, 50 %…
- La ubicación del teléfono mientras caminas.
- Los mensajes de un chat a medida que llegan.
- Las líneas de un archivo enorme, que no cabe entero en memoria.

Para esto Swift tiene las **secuencias asíncronas**: como un array, pero cuyos elementos llegan con el tiempo. Ya usaste una sin saberlo: el grupo de tareas, que recorrías con `for await`.

## Recorrer con `for await`

Una secuencia asíncrona se recorre con **`for await`**: en cada vuelta, el bucle espera (sin bloquear) a que llegue el siguiente valor. Cuando la secuencia termina, el bucle también:

```swift title="progreso.swift"
func progresoDeDescarga() -> AsyncStream<Int> {
    let (progreso, continuacion) = AsyncStream.makeStream(of: Int.self)

    let productor = Task {
        defer { continuacion.finish() }
        for porcentaje in stride(from: 0, through: 100, by: 25) {
            try await Task.sleep(for: .milliseconds(300))
            continuacion.yield(porcentaje)
        }
    }

    continuacion.onTermination = { _ in
        productor.cancel()
    }

    return progreso
}

for await porcentaje in progresoDeDescarga() {
    print("Descargando… \(porcentaje) %")
}
print("¡Descarga completa!")
```

```salida
Descargando… 0 %
Descargando… 25 %
Descargando… 50 %
Descargando… 75 %
Descargando… 100 %
¡Descarga completa!
```

Cada línea aparece 0,3 segundos después de la anterior, a medida que llega. La parte de abajo, la que **usa** la secuencia, es muy sencilla: un `for await`. La de arriba, la que la **crea**, tiene más piezas. Vamos con ellas.

## Crear una secuencia: `AsyncStream`

`AsyncStream<Int>` es una secuencia asíncrona de enteros que tú mismo alimentas:

1. **`AsyncStream.makeStream(of: Int.self)`** crea dos cosas, que se reciben en una tupla: la secuencia (`progreso`), que es lo que se entrega a quien quiera escuchar, y su **continuación** (`continuacion`), que es el "tubo" por el que tú metes valores.
2. Una tarea, el **productor**, genera los valores. Con **`continuacion.yield(porcentaje)`** envía cada uno: en ese momento, el `for await` de quien escucha recibe una vuelta más. (`stride(from:through:by:)` lo viste en la lección de `for`: cuenta de 25 en 25.)
3. **`continuacion.finish()`** cierra la secuencia: el `for await` termina. Está en un `defer` (lección de cancelar) para que se llame siempre, también si el productor se cancela.
4. **`continuacion.onTermination`** es un closure que Swift llama cuando la secuencia termina por cualquier motivo, incluido que quien escuchaba **deje de escuchar**. Ahí cancelamos al productor, para que no siga trabajando para nadie.
5. La función devuelve la secuencia, y se termina de inmediato: el productor sigue trabajando por su cuenta, y cada valor llega cuando llega.

## Dejar de escuchar

Quien escucha puede salir del bucle cuando quiera con `break`. Para comprobar que el productor se entera, este ejemplo imprime cada envío:

```swift title="dejar-de-escuchar.swift"
func progresoDeDescarga() -> AsyncStream<Int> {
    let (progreso, continuacion) = AsyncStream.makeStream(of: Int.self)

    let productor = Task {
        defer { continuacion.finish() }
        for porcentaje in stride(from: 0, through: 100, by: 25) {
            try await Task.sleep(for: .milliseconds(300))
            print("  (envío \(porcentaje))")
            continuacion.yield(porcentaje)
        }
    }

    continuacion.onTermination = { _ in
        print("  (nadie escucha: paro)")
        productor.cancel()
    }

    return progreso
}

func mostrarHastaLaMitad() async {
    for await porcentaje in progresoDeDescarga() {
        print("Descargando… \(porcentaje) %")
        if porcentaje >= 50 {
            break
        }
    }
    print("Ya no me interesa el resto")
}

await mostrarHastaLaMitad()
```

```salida
  (envío 0)
Descargando… 0 %
  (envío 25)
Descargando… 25 %
  (envío 50)
Descargando… 50 %
  (nadie escucha: paro)
Ya no me interesa el resto
```

Al hacer `break`, el bucle suelta la secuencia, Swift llama a `onTermination` y el productor se cancela: los envíos de 75 y 100 nunca ocurren. Sin el `onTermination`, el productor seguiría trabajando hasta el final aunque nadie escuchara.

> [!aviso] En la parte principal de un script
>
> Haz la prueba de `break` dentro de una función, como aquí. En la parte principal de un script, Swift mantiene viva la secuencia hasta que termina el programa, así que el productor no se entera de que dejaste de escuchar. En una app, el código que escucha siempre está dentro de funciones, así que no te afectará.

## Transformar secuencias

Las secuencias asíncronas tienen versiones de las funciones que ya conoces de los arrays, como `filter`, `map` y `prefix` (que se queda con los primeros elementos):

```swift title="transformar.swift"
func progresoDeDescarga() -> AsyncStream<Int> {
    let (progreso, continuacion) = AsyncStream.makeStream(of: Int.self)

    let productor = Task {
        defer { continuacion.finish() }
        for porcentaje in stride(from: 0, through: 100, by: 25) {
            try await Task.sleep(for: .milliseconds(300))
            continuacion.yield(porcentaje)
        }
    }

    continuacion.onTermination = { _ in
        productor.cancel()
    }

    return progreso
}

let mitades = progresoDeDescarga()
    .filter { $0 % 50 == 0 }
    .map { "Vamos por el \($0) %" }

for await mensaje in mitades {
    print(mensaje)
}
```

```salida
Vamos por el 0 %
Vamos por el 50 %
Vamos por el 100 %
```

Igual que con los arrays, cada función devuelve una secuencia nueva, y se pueden encadenar. La diferencia es que nada se calcula por adelantado: cada valor pasa por `filter` y por `map` justo cuando llega.

## Dónde las encontrarás

En las apps no crearás muchas `AsyncStream`: lo habitual es **consumir** las que te dan los frameworks de Apple. Por ejemplo, las líneas de un archivo o de una respuesta de internet (`for try await linea in url.lines`), los avisos del sistema (`NotificationCenter.default.notifications(named:)`) o las actualizaciones de ubicación. Todas se recorren igual, con `for await`. Y en SwiftUI, el modificador `.task` es el sitio ideal para escucharlas: cuando la pantalla desaparece, la tarea se cancela y el bucle termina solo.

> [!resumen] En resumen
>
> Una secuencia asíncrona entrega valores a lo largo del tiempo y se recorre con `for await`, que espera cada valor sin bloquear. `AsyncStream.makeStream(of:)` crea una secuencia y su continuación: un productor envía valores con `yield` y la cierra con `finish`. `onTermination` avisa cuando la secuencia termina o nadie escucha: úsalo para cancelar al productor. `filter`, `map` y `prefix` transforman la secuencia valor a valor.

> [!ejercicio] Practica
>
> 1. Cambia `progresoDeDescarga` para que avance de 10 en 10. ¿Cuántas líneas se imprimen ahora?
> 2. En `transformar.swift`, usa `.prefix(2)` en lugar de `filter` y `map`. ¿Qué se imprime? ¿Se entera el productor de que ya no hace falta? (Pruébalo dentro de una función, con un `print` en `onTermination`.)
> 3. Crea `func cuentaAtras(desde inicio: Int) -> AsyncStream<Int>` que envíe un número por segundo hasta llegar a 0, y recórrela imprimiendo "¡Despegue!" al final.
> 4. Crea una secuencia de mensajes de chat (`AsyncStream<String>`) que envíe tres mensajes con esperas distintas, y muéstralos con la hora relativa a la que llegan.

> [!nota] Esta lección en Kotlin
>
> [Valores que llegan poco a poco: Flow](/cursos/kotlin/concurrencia/secuencias-asincronas.html): en Kotlin, con `flow { emit() }` y `collect`.
