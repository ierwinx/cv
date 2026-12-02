---
titulo: "Errores en código asíncrono"
resumen: "Funciones `async throws`, llamarlas con `try await` y atrapar sus errores; qué pasa cuando falla una de varias operaciones a la vez con `async let` y con `withThrowingTaskGroup`, cómo evitar que un fallo tumbe a las demás y por qué un `Task` puede fallar en silencio."
minutos: 14
orden: 6
---

Las descargas de verdad fallan: no hay conexión, el servidor no responde, la foto ya no existe. En el módulo de Fundamentos aprendiste a lanzar y atrapar errores con `throws`, `try` y `do`/`catch`. Todo eso sigue valiendo en el código asíncrono, con algunas novedades cuando hay **varias cosas a la vez** y una de ellas falla.

## `async throws` y `try await`

Una función puede ser asíncrona **y** lanzar errores. Se escriben las dos palabras, en este orden: `async throws`.

```swift title="falla-una.swift"
enum ErrorDeDescarga: Error {
    case sinConexion
    case noEncontrada(Int)
}

func descargarFoto(_ numero: Int) async throws -> String {
    try await Task.sleep(for: .seconds(numero))
    if numero == 2 {
        throw ErrorDeDescarga.noEncontrada(numero)
    }
    return "foto\(numero).jpg"
}

do {
    let foto = try await descargarFoto(1)
    print("Descargada: \(foto)")
    let otra = try await descargarFoto(2)
    print("Descargada: \(otra)")
} catch ErrorDeDescarga.noEncontrada(let numero) {
    print("No se encontró la foto \(numero)")
} catch {
    print("Error: \(error)")
}
```

```salida
Descargada: foto1.jpg
No se encontró la foto 2
```

- En la simulación, la foto número 2 siempre falla, y cada foto tarda tantos segundos como su número.
- Al llamarla se escriben `try` y `await`, también en ese orden: `try await`. (Si los inviertes, Swift te avisa: *"'try' must precede 'await'"*.)
- El `do`/`catch` funciona igual que siempre: el primer `catch` atrapa un caso concreto del enum (y saca su número) y el último, cualquier otro error.
- Fíjate en que `Task.sleep` ya no lleva `try?`, sino `try`: como ahora la función lanza errores, el error de `Task.sleep` (el de cancelación, que verás en la próxima lección) simplemente se propaga hacia arriba.

> [!nota] ¿Y los errores tipados?
>
> En Fundamentos usaste `throws(ErrorDeX)` para decir exactamente qué error se lanza. Aquí la función usa `throws` sin tipo, porque además de `ErrorDeDescarga` puede llegar el error de cancelación de `Task.sleep`. En el código asíncrono es lo más habitual.

## Cuando falla una de varias: `async let`

Si lanzas varias operaciones a la vez con `async let` y una falla, el error aparece al hacer `try await` de esa operación:

```swift title="async-let.swift"
enum ErrorDeDescarga: Error {
    case noEncontrada(Int)
}

func descargarFoto(_ numero: Int) async throws -> String {
    try await Task.sleep(for: .seconds(numero))
    if numero == 2 {
        throw ErrorDeDescarga.noEncontrada(numero)
    }
    return "foto\(numero).jpg"
}

do {
    async let primera = descargarFoto(1)
    async let segunda = descargarFoto(2)

    let fotos = try await [primera, segunda]
    print("Descargadas: \(fotos)")
} catch {
    print("Falló: \(error)")
}
```

```salida
Falló: noEncontrada(2)
```

Un solo fallo hace que **toda** la expresión falle: no obtienes la primera foto aunque se haya descargado bien. Y al salir del bloque, Swift **cancela** las operaciones `async let` que siguieran en marcha, así que nada se queda trabajando para nadie.

## Cuando falla una de varias: grupos

Para grupos de tareas que pueden fallar, se usa la versión con errores: **`withThrowingTaskGroup`**, y los resultados se recorren con **`for try await`**:

```swift title="grupo-con-errores.swift"
enum ErrorDeDescarga: Error {
    case noEncontrada(Int)
}

func descargarFoto(_ numero: Int) async throws -> String {
    try await Task.sleep(for: .seconds(numero))
    if numero == 2 {
        throw ErrorDeDescarga.noEncontrada(numero)
    }
    return "foto\(numero).jpg"
}

let reloj = ContinuousClock()
let tiempo = await reloj.measure {
    do {
        try await withThrowingTaskGroup(of: String.self) { grupo in
            for numero in [1, 2, 3] {
                grupo.addTask {
                    try await descargarFoto(numero)
                }
            }

            for try await foto in grupo {
                print("Descargada: \(foto)")
            }
        }
    } catch ErrorDeDescarga.noEncontrada(let numero) {
        print("No se encontró la foto \(numero)")
    } catch {
        print("Error: \(error)")
    }
}

print("Tiempo: \(tiempo.components.seconds) s")
```

```salida
Descargada: foto1.jpg
No se encontró la foto 2
Tiempo: 2 s
```

Esto es lo que pasa, segundo a segundo:

1. Al segundo 1 llega la foto 1, y se imprime.
2. Al segundo 2 falla la foto 2. `for try await` lanza ese error, que sale del grupo.
3. Al salir con un error, el grupo **cancela** las tareas que quedaban: la foto 3, que habría terminado al segundo 3, se abandona. Por eso todo tarda **2 segundos**, no 3.

Es la regla de la concurrencia estructurada: si algo falla, no tiene sentido seguir gastando red y batería en un trabajo cuyo resultado ya no se va a usar.

## Que un fallo no tumbe a las demás

A veces prefieres lo contrario: si una foto falla, que se muestren las demás. Entonces atrapa el error **dentro de cada tarea**, con `try?`, para que devuelva `nil` en lugar de lanzar:

```swift title="cada-una.swift"
enum ErrorDeDescarga: Error {
    case noEncontrada(Int)
}

func descargarFoto(_ numero: Int) async throws -> String {
    try await Task.sleep(for: .seconds(numero))
    if numero == 2 {
        throw ErrorDeDescarga.noEncontrada(numero)
    }
    return "foto\(numero).jpg"
}

let fotos = await withTaskGroup(of: String?.self) { grupo in
    for numero in [1, 2, 3] {
        grupo.addTask {
            try? await descargarFoto(numero)
        }
    }

    var fotos: [String] = []
    for await foto in grupo {
        if let foto {
            fotos.append(foto)
        }
    }
    return fotos
}

print("Descargadas: \(fotos)")
```

```salida
Descargadas: ["foto1.jpg", "foto3.jpg"]
```

- Cada tarea devuelve un `String?`: la foto, o `nil` si falló. Por eso el grupo es `of: String?.self`.
- Como ninguna tarea lanza errores, vale `withTaskGroup` normal, y se recorre con `for await`, sin `try`.
- `if let foto` descarta los `nil`.

## Los errores de un `Task`

Una tarea creada con `Task { … }` también puede lanzar errores. Su tipo lo dice: `Task<String, Error>`, una tarea que produce un `String` o falla con un `Error`. El error aparece al pedir su valor, con `try await tarea.value`:

```swift title="tarea-con-errores.swift"
enum ErrorDeDescarga: Error {
    case noEncontrada(Int)
}

func descargarFoto(_ numero: Int) async throws -> String {
    try await Task.sleep(for: .seconds(numero))
    if numero == 2 {
        throw ErrorDeDescarga.noEncontrada(numero)
    }
    return "foto\(numero).jpg"
}

let tarea = Task {
    try await descargarFoto(2)
}

do {
    let foto = try await tarea.value
    print("Descargada: \(foto)")
} catch {
    print("La tarea falló: \(error)")
}
```

```salida
La tarea falló: noEncontrada(2)
```

> [!aviso] Un `Task` puede fallar en silencio
>
> Si nadie espera el valor de una tarea, su error **se pierde sin avisar**: no se imprime nada y la app sigue como si nada. Es justo lo que pasa en la acción de un botón, donde lanzas la tarea y no la esperas. Por eso, en esos casos, atrapa los errores **dentro** de la tarea y avisa a la persona:
>
> ```swift
> Task {
>     do {
>         let foto = try await descargarFoto(1)
>         print("Descargada: \(foto)")
>     } catch {
>         print("No se pudo descargar: \(error)")   // en una app: mostrar un mensaje
>     }
> }
> ```

> [!resumen] En resumen
>
> Una función `async throws` se llama con `try await` y sus errores se atrapan con `do`/`catch`, como siempre. Si falla una de varias operaciones lanzadas con `async let` o con `withThrowingTaskGroup` (recorrido con `for try await`), el error sale del bloque y las operaciones que quedaban se **cancelan**. Para que un fallo no tumbe a las demás, atrapa el error dentro de cada tarea (por ejemplo, con `try?`). Un `Task` guarda su error hasta que alguien pide `try await tarea.value`; si nadie lo pide, se pierde: atrápalo dentro.

> [!ejercicio] Practica
>
> 1. En `falla-una.swift`, cambia la segunda descarga por la foto 3. ¿Qué se imprime ahora?
> 2. En `grupo-con-errores.swift`, cambia el álbum a `[1, 3, 4, 2]`. Predice qué fotos llegan a imprimirse y cuánto tarda.
> 3. Modifica `cada-una.swift` para que, además de las fotos descargadas, cuente cuántas fallaron y lo imprima: "1 foto no se pudo descargar".
> 4. Añade a `ErrorDeDescarga` una propiedad calculada `mensaje` con un texto para cada caso (como en el proyecto del módulo anterior) y úsala en los `catch`.

> [!nota] Esta lección en Kotlin
>
> [Excepciones en corrutinas](/cursos/kotlin/concurrencia/errores-en-tareas.html): lo mismo en Kotlin, donde una corrutina que falla cancela su ámbito.
