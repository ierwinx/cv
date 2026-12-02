---
titulo: "Cancelar tareas"
resumen: "Detener trabajo que ya no hace falta con `cancel()`: por qué la cancelación es cooperativa, comprobarla con `Task.checkCancellation()`, no tragársela con `try?`, limpiar con `defer` y poner un tiempo límite a una operación."
minutos: 15
orden: 7
---

La persona pulsa "Descargar" y, a mitad de camino, se arrepiente y pulsa "Cancelar". O cierra la pantalla antes de que termine. O busca "gat", y antes de que lleguen los resultados ya escribió "gato", así que la primera búsqueda sobra. En todos esos casos hay trabajo en marcha cuyo resultado **ya no le importa a nadie**, y seguir con él solo gasta red y batería. Hay que **cancelarlo**.

## `cancel()`

Una tarea se cancela con su método `cancel()`:

```swift title="cancelar.swift"
func descargarFoto(_ numero: Int) async throws -> String {
    try await Task.sleep(for: .seconds(numero))
    return "foto\(numero).jpg"
}

let tarea = Task {
    try await descargarFoto(3)
}

try await Task.sleep(for: .seconds(1))
print("La persona pulsa «Cancelar»")
tarea.cancel()

do {
    let foto = try await tarea.value
    print("Descargada: \(foto)")
} catch is CancellationError {
    print("Descarga cancelada")
}
```

```salida
La persona pulsa «Cancelar»
Descarga cancelada
```

- La descarga iba a tardar 3 segundos. Al segundo 1, `tarea.cancel()` la cancela.
- `Task.sleep` se da cuenta de la cancelación, deja de esperar y lanza un **`CancellationError`**. El error sube por `descargarFoto` hasta la tarea, y `try await tarea.value` lo relanza.
- `catch is CancellationError` atrapa solo ese tipo de error. `is` comprueba el tipo, como viste en la lección de herencia.
- Fíjate en que el programa principal usa `try await Task.sleep` sin `do`: en la parte principal de un script se puede usar `try` directamente. Si hubiera un error, el programa se detendría.

Recuerda también lo que ya viste: las operaciones `async let` y las tareas de un grupo se cancelan **solas** cuando su bloque termina con un error o antes de esperarlas. A `cancel()` solo lo necesitas para las tareas que creas con `Task { … }`.

## La cancelación es cooperativa

Aquí viene lo importante: `cancel()` **no detiene** la tarea a la fuerza. Solo le pone una marca: "te han cancelado". Es la tarea la que tiene que mirar esa marca y decidir parar. A esto se le llama cancelación **cooperativa**.

`Task.sleep` coopera: mira la marca y para. Pero un cálculo que nunca espera no mira nada. En este ejemplo, `trabajarUnRato()` simula un cálculo que **ocupa el procesador** durante 0,4 segundos, sin esperar a nada:

```swift title="no-coopera.swift"
func trabajarUnRato() {
    let fin = ContinuousClock.now + .milliseconds(400)
    while ContinuousClock.now < fin { }
}

func procesar(partes: Int) async throws {
    for parte in 1...partes {
        trabajarUnRato()
        print("Parte \(parte) de \(partes) lista")
    }
}

let tarea = Task {
    try await procesar(partes: 5)
}

try await Task.sleep(for: .seconds(1))
tarea.cancel()

do {
    try await tarea.value
    print("Terminado")
} catch is CancellationError {
    print("Cancelado")
}
```

```salida
Parte 1 de 5 lista
Parte 2 de 5 lista
Parte 3 de 5 lista
Parte 4 de 5 lista
Parte 5 de 5 lista
Terminado
```

- `ContinuousClock.now + .milliseconds(400)` calcula el instante que será dentro de 0,4 segundos, y el `while` vacío da vueltas sin parar hasta que llega. Es una forma de simular trabajo pesado; en un programa real sería, por ejemplo, aplicar un filtro a una foto.
- La tarea se canceló al segundo 1, ¡pero procesó las cinco partes igualmente! Nadie miró la marca.

Para cooperar, comprueba la cancelación en cada vuelta con **`try Task.checkCancellation()`**, que lanza un `CancellationError` si la tarea está cancelada:

```swift title="coopera.swift"
func trabajarUnRato() {
    let fin = ContinuousClock.now + .milliseconds(400)
    while ContinuousClock.now < fin { }
}

func procesar(partes: Int) async throws {
    for parte in 1...partes {
        try Task.checkCancellation()
        trabajarUnRato()
        print("Parte \(parte) de \(partes) lista")
    }
}

let tarea = Task {
    try await procesar(partes: 5)
}

try await Task.sleep(for: .seconds(1))
tarea.cancel()

do {
    try await tarea.value
    print("Terminado")
} catch is CancellationError {
    print("Cancelado")
}
```

```salida
Parte 1 de 5 lista
Parte 2 de 5 lista
Parte 3 de 5 lista
Cancelado
```

La parte 3 empezó antes de la cancelación (al segundo 0,8) y terminó; al empezar la 4, la comprobación vio la marca y paró. Si prefieres no lanzar un error, también puedes preguntar con **`Task.isCancelled`**, que es un `Bool`: `if Task.isCancelled { break }`.

> [!consejo] ¿Dónde comprobar?
>
> Al principio de cada vuelta de un bucle largo, y antes de empezar algo caro. No hace falta antes de cada `await` de funciones de Swift como `Task.sleep`: ellas ya comprueban la cancelación por su cuenta.

## No te tragues la cancelación

En las primeras lecciones del módulo escribiste `try? await Task.sleep(…)` para simplificar. Ahora que sabes qué error puede lanzar, mira lo que provoca:

```swift title="traga.swift"
let tarea = Task {
    for paso in 1...4 {
        try? await Task.sleep(for: .seconds(1))
        print("Paso \(paso)")
    }
}

try await Task.sleep(for: .milliseconds(1500))
tarea.cancel()
await tarea.value
```

```salida
Paso 1
Paso 2
Paso 3
Paso 4
```

La tarea se canceló al segundo 1,5, pero siguió hasta el final: `try?` convirtió cada `CancellationError` en `nil` y lo descartó, así que la tarea nunca se enteró. (Los pasos 2, 3 y 4 aparecen de golpe, porque `Task.sleep` ya no espera en una tarea cancelada.)

La solución es dejar que el error suba con `try`, como en `descargarFoto`: entonces la tarea se detiene en cuanto se cancela. Usa `try?` solo cuando de verdad no te importe que algo falle, y nunca en un bucle que deba poder cancelarse.

## Limpiar al salir: `defer`

A veces una operación tiene que **recoger** al terminar, salga bien, salga mal o se cancele: cerrar una conexión, borrar un archivo temporal, ocultar la rueda de "cargando". Para eso Swift tiene **`defer`**: el código de un bloque `defer { … }` se ejecuta **justo antes de salir** de la función, sea como sea.

```swift title="defer.swift"
func descargarFoto(_ numero: Int) async throws -> String {
    print("Abro la conexión de la foto \(numero)")
    defer {
        print("Cierro la conexión de la foto \(numero)")
    }

    try await Task.sleep(for: .seconds(numero))
    return "foto\(numero).jpg"
}

let tarea = Task {
    try await descargarFoto(3)
}

try await Task.sleep(for: .seconds(1))
tarea.cancel()

do {
    print(try await tarea.value)
} catch {
    print("Cancelada")
}
```

```salida
Abro la conexión de la foto 3
Cierro la conexión de la foto 3
Cancelada
```

`defer` se escribe al principio, justo después de abrir, para que se vea que abrir y cerrar van juntos, pero se ejecuta al final. Aquí, `Task.sleep` lanzó el error de cancelación, la función salió, y antes de salir se ejecutó el `defer`.

## Un tiempo límite

Otro motivo para cancelar: que algo tarde **demasiado**. Si el servidor no responde en 2 segundos, mejor rendirse y avisar. Swift no trae una función de "tiempo límite", pero se construye con lo que ya sabes: un grupo con **dos** tareas que compiten, la operación y un temporizador. La primera que termine gana, y la otra se cancela.

```swift title="limite.swift"
enum ErrorDeDescarga: Error {
    case tiempoAgotado
}

func descargarFoto(_ numero: Int) async throws -> String {
    try await Task.sleep(for: .seconds(numero))
    return "foto\(numero).jpg"
}

func descargarConLimite(_ numero: Int) async throws -> String {
    try await withThrowingTaskGroup(of: String.self) { grupo in
        defer { grupo.cancelAll() }

        grupo.addTask {
            try await descargarFoto(numero)
        }
        grupo.addTask {
            try await Task.sleep(for: .seconds(2))
            throw ErrorDeDescarga.tiempoAgotado
        }

        guard let foto = try await grupo.next() else {
            throw ErrorDeDescarga.tiempoAgotado
        }
        return foto
    }
}

for numero in [1, 5] {
    do {
        print("Descargada: \(try await descargarConLimite(numero))")
    } catch {
        print("La foto \(numero) tardó demasiado")
    }
}
```

```salida
Descargada: foto1.jpg
La foto 5 tardó demasiado
```

- `grupo.next()` espera al **primer** resultado que llegue y lo devuelve (o lanza su error). Devuelve un opcional, que es `nil` solo si el grupo no tiene tareas; el `guard` cubre ese caso.
- Si la foto llega antes de 2 segundos, `next()` la devuelve. Si el temporizador termina antes, lanza `tiempoAgotado`.
- `defer { grupo.cancelAll() }` cancela al salir la tarea que perdió la carrera, gane quien gane. Sin él, el grupo esperaría a la foto 5 los 5 segundos completos antes de terminar.

> [!resumen] En resumen
>
> `tarea.cancel()` cancela una tarea, pero solo la marca: la cancelación es cooperativa. Las funciones de Swift que esperan, como `Task.sleep`, la comprueban y lanzan `CancellationError`; en tus bucles largos, comprueba con `try Task.checkCancellation()` o `Task.isCancelled`. No te tragues ese error con `try?`. `defer { … }` ejecuta código al salir de una función, también si se cancela. Para un tiempo límite, haz competir la operación con un temporizador en un grupo, quédate con `grupo.next()` y cancela el resto con `cancelAll()`.

> [!ejercicio] Practica
>
> 1. En `coopera.swift`, cambia la espera antes de cancelar a `.milliseconds(1500)`. ¿Cuántas partes se procesan ahora? Razónalo antes de ejecutarlo.
> 2. Cambia `coopera.swift` para usar `if Task.isCancelled { break }` en lugar de `checkCancellation()`. ¿Qué se imprime al final ahora, "Terminado" o "Cancelado"? ¿Por qué?
> 3. Arregla `traga.swift` para que la tarea se detenga al cancelarla. Pista: el closure de la tarea puede lanzar errores.
> 4. Añade a `descargarConLimite` un parámetro `segundos: Int` para elegir el tiempo límite, y prueba la foto 3 con límites de 2 y de 4 segundos.

> [!nota] Esta lección en Kotlin
>
> [Cancelar corrutinas](/cursos/kotlin/concurrencia/cancelar-tareas.html): en Kotlin, con `cancel()`, `ensureActive()`, `finally` y `withTimeout`, que ya viene hecho.
