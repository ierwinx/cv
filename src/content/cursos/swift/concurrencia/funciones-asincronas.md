---
titulo: "Funciones asíncronas: async y await"
resumen: "Declarar funciones que pueden esperar sin bloquear con `async`, llamarlas con `await`, esperar con `Task.sleep` en lugar de `Thread.sleep` y entender qué es un punto de suspensión."
minutos: 12
orden: 2
---

En la lección anterior, `Thread.sleep` dejaba el hilo **parado** durante la espera. Swift tiene una forma de esperar que no bloquea: las **funciones asíncronas**. Mientras una función asíncrona espera, el hilo queda libre para hacer otras cosas, como dibujar la pantalla.

## `async`: esta función puede esperar

Una función asíncrona se declara con la palabra **`async`** después de los paréntesis:

```swift title="asincrona.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

print("Empiezo a descargar")
let foto = await descargarFoto(1)
print("Descargada: \(foto)")
```

```salida
Empiezo a descargar
Descargada: foto1.jpg
```

- `async` en la firma avisa: "esta función **puede tener que esperar** antes de devolver su resultado". Va justo antes de la flecha, en el mismo sitio que `throws`.
- `Task.sleep(for: .seconds(1))` espera un segundo **sin bloquear** el hilo. Es la versión asíncrona de `Thread.sleep`, y no necesita `import Foundation`. También acepta `.milliseconds(500)`.
- `await` al llamarla marca el punto donde el programa **espera** el resultado.

Sobre el `try?`: `Task.sleep` puede lanzar un error si alguien **cancela** la espera (lo verás en la lección de cancelar tareas). Por ahora, `try?` simplemente lo ignora.

## `await`: aquí se puede esperar

Cada llamada a una función `async` lleva `await` delante. Es obligatorio, y es una gran ventaja: al leer el código, **ves exactamente dónde puede haber una espera**. Si lo olvidas, Swift no compila:

```swift title="sin-await.swift" falla
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

func descargarAlbum() async -> [String] {
    let primera = descargarFoto(1)
    return [primera]
}
```

```salida
sin-await.swift:7:19: error: expression is 'async' but is not marked with 'await'
```

"La expresión es `async` pero no está marcada con `await`". La solución es escribir `let primera = await descargarFoto(1)`.

Cada `await` es un **punto de suspensión**: un sitio donde la función puede **pausarse**. Cuando una función asíncrona llega a una espera, no se queda ocupando el hilo: se suspende, deja el hilo libre para otro trabajo y, cuando llega lo que esperaba, continúa donde lo dejó. Para quien lee el código, todo parece ir en orden, de arriba abajo, como siempre.

## Solo desde código asíncrono

Hay una regla importante: **una función `async` solo se puede llamar desde código asíncrono**, es decir, desde otra función `async` (como `descargarAlbum` arriba) o desde la parte principal de un script que ya use `await`. Desde una función normal, no se puede:

```swift title="desde-normal.swift" falla
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

func botonPulsado() {
    let foto = await descargarFoto(1)
    print(foto)
}
```

```salida
desde-normal.swift:7:22: error: 'async' call in a function that does not support concurrency
```

"Llamada `async` en una función que no admite concurrencia". Tiene sentido: una función normal no sabe pausarse, así que no puede esperar sin bloquear. ¿Cómo se pasa entonces del mundo normal al asíncrono, por ejemplo cuando se pulsa un botón? Con una **tarea**, que verás en dos lecciones.

## Varias esperas seguidas

Con lo que sabes, descarga las tres fotos de la lección anterior:

```swift title="tres-fotos.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

let reloj = ContinuousClock()
let tiempo = await reloj.measure {
    for numero in 1...3 {
        let foto = await descargarFoto(numero)
        print("Descargada: \(foto)")
    }
}

print("Tiempo: \(tiempo.components.seconds) s")
```

```salida
Descargada: foto1.jpg
Descargada: foto2.jpg
Descargada: foto3.jpg
Tiempo: 3 s
```

Fíjate en `await reloj.measure { … }`: como dentro hay esperas, la medición también se espera.

Siguen siendo **tres segundos**. ¿Entonces qué hemos ganado? Que durante esos tres segundos el hilo **no está bloqueado**: en una app, la pantalla seguiría respondiendo. Pero las fotos se siguen descargando **una detrás de otra**, porque cada `await` espera a que termine la anterior antes de empezar la siguiente. En la próxima lección harás que las tres se descarguen **a la vez**.

> [!resumen] En resumen
>
> Una función `async` puede esperar sin bloquear el hilo. Se llama con `await`, que marca un punto de suspensión: ahí la función puede pausarse y dejar el hilo libre. Olvidar `await` es un error de compilación, y una función `async` solo se puede llamar desde código asíncrono. `Task.sleep(for:)` espera sin bloquear; `Thread.sleep`, bloqueando. Varias llamadas con `await` seguidas se ejecutan una detrás de otra.

> [!ejercicio] Practica
>
> 1. Escribe `func prepararCafe() async -> String` que espere 2 segundos y devuelva `"☕ Café listo"`. Llámala y muestra el resultado.
> 2. Escribe `func descargarAlbum() async -> [String]` que descargue las fotos 1 a 4 con un bucle y devuelva la lista. Mide cuánto tarda.
> 3. Cambia el tiempo de espera de `descargarFoto` a `.milliseconds(500)`. ¿Cuánto tarda ahora `tres-fotos.swift`?
> 4. Combina lo de módulos anteriores: escribe `func descargarFoto(_ numero: Int) async throws -> String` que lance un error si el número es negativo. ¿En qué orden van `try` y `await` al llamarla? (Pista: prueba las dos formas y lee el aviso que da Swift.)

> [!nota] Esta lección en Kotlin
>
> [Funciones suspend](/cursos/kotlin/concurrencia/funciones-asincronas.html): la misma idea en Kotlin, con `suspend`.
