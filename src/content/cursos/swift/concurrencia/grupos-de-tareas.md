---
titulo: "Grupos de tareas"
resumen: "Lanzar a la vez un número de operaciones que no conoces al escribir el código con `withTaskGroup`: añadir tareas en un bucle, recibir los resultados según terminan con `for await` y conservar el orden original cuando hace falta."
minutos: 13
orden: 5
---

`async let` es perfecto cuando sabes cuántas cosas vas a lanzar: tres fotos, un perfil con tres datos. Pero ¿y si tienes que descargar **todas** las fotos de un álbum, sean 3 o 300? No puedes escribir 300 líneas `async let`. Para un número variable de operaciones, Swift tiene los **grupos de tareas**.

## `withTaskGroup`

En este ejemplo, la foto número 1 tarda un segundo; la 2, dos segundos; y la 3, tres. Así verás en qué orden terminan:

```swift title="grupo.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(numero))
    return "foto\(numero).jpg"
}

let album = [3, 1, 2]

let reloj = ContinuousClock()
let tiempo = await reloj.measure {
    await withTaskGroup(of: String.self) { grupo in
        for numero in album {
            grupo.addTask {
                await descargarFoto(numero)
            }
        }

        for await foto in grupo {
            print("Descargada: \(foto)")
        }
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

Vamos por partes:

- `withTaskGroup(of: String.self) { grupo in … }` crea un **grupo de tareas**. `of: String.self` dice qué devuelve cada tarea del grupo: aquí, un `String`. Dentro de las llaves, `grupo` es el grupo.
- `grupo.addTask { … }` añade una tarea al grupo, y empieza a ejecutarse en ese momento. Como está dentro de un `for`, se añade una por cada foto del álbum, sean las que sean.
- `for await foto in grupo` recorre los resultados **según van llegando**. Es un `for` con `await`: en cada vuelta espera al siguiente resultado que termine.
- Las tres descargas van a la vez: el grupo tarda lo que la más lenta, **3 segundos**, no 1 + 2 + 3 = 6.

Fíjate en el orden de la salida: el álbum era `[3, 1, 2]`, pero las fotos llegan **en el orden en que terminan**: primero la 1, que es la más rápida. Es una característica de los grupos, no un error, y muy útil: puedes mostrar cada foto en cuanto llega, sin esperar a las lentas.

Como `async let`, un grupo es concurrencia **estructurada**: `withTaskGroup` no termina hasta que terminan todas sus tareas. Si no recorres los resultados, Swift los espera igualmente al cerrar el grupo.

## Devolver los resultados

El grupo devuelve lo que devuelvan sus llaves. Así puedes juntar los resultados en un array y usarlos fuera:

```swift title="juntar.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(numero))
    return "foto\(numero).jpg"
}

let fotos = await withTaskGroup(of: String.self) { grupo in
    for numero in [2, 1] {
        grupo.addTask { await descargarFoto(numero) }
    }

    var fotos: [String] = []
    for await foto in grupo {
        fotos.append(foto)
    }
    return fotos
}

print(fotos)
```

```salida
["foto1.jpg", "foto2.jpg"]
```

Otra vez en orden de llegada: la 1 antes que la 2.

## Conservar el orden

A veces el orden importa: las fotos de un álbum deben mostrarse como estaban. Como los resultados llegan desordenados, el truco es que cada tarea devuelva también **su posición**, en una tupla, y colocar cada resultado en su sitio:

```swift title="en-orden.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(numero))
    return "foto\(numero).jpg"
}

func descargarAlbum(_ album: [Int]) async -> [String] {
    await withTaskGroup(of: (Int, String).self) { grupo in
        for (posicion, numero) in album.enumerated() {
            grupo.addTask {
                (posicion, await descargarFoto(numero))
            }
        }

        var fotos = Array(repeating: "", count: album.count)
        for await (posicion, foto) in grupo {
            fotos[posicion] = foto
        }
        return fotos
    }
}

print(await descargarAlbum([3, 1, 2]))
```

```salida
["foto3.jpg", "foto1.jpg", "foto2.jpg"]
```

- Ahora cada tarea devuelve una tupla `(Int, String)`: su posición en el álbum y la foto. Por eso el grupo es `of: (Int, String).self`.
- `Array(repeating: "", count: album.count)` crea un array con un hueco vacío por foto.
- `for await (posicion, foto) in grupo` separa la tupla, y `fotos[posicion] = foto` pone cada foto en su hueco, llegue cuando llegue.

> [!consejo] `async let` o grupo
>
> Pocas operaciones fijas, cada una de su tipo (nombre, publicaciones, amigos): `async let`. Muchas operaciones iguales, en número variable (todas las fotos, todos los archivos): grupo de tareas.

> [!resumen] En resumen
>
> `withTaskGroup(of: Tipo.self) { grupo in … }` crea un grupo; `grupo.addTask { … }` añade y empieza una tarea, también dentro de un bucle. `for await resultado in grupo` recibe los resultados en el orden en que terminan. El grupo devuelve lo que devuelvan sus llaves y no termina hasta que terminan todas sus tareas. Para conservar el orden original, haz que cada tarea devuelva su posición.

> [!ejercicio] Practica
>
> 1. Cambia el álbum de `grupo.swift` a `[4, 2, 3, 1]`. Predice el orden de la salida y el tiempo total antes de ejecutarlo.
> 2. Escribe `func tamanos(de archivos: [String]) async -> [String: Int]` que, con un grupo, "mida" cada archivo (espera 1 segundo y devuelve `nombre.count * 100`) y devuelva un diccionario nombre → tamaño. Pista: el grupo es `of: (String, Int).self`.
> 3. Usa un grupo para descargar las fotos del 1 al 10 (`1...10`) con una espera de `.milliseconds(500)` cada una. ¿Cuánto tarda? ¿Y si fueran 100?
> 4. Modifica `juntar.swift` para que, en cuanto llega cada foto, imprima cuántas van: "1 de 2", "2 de 2".

> [!nota] Esta lección en Kotlin
>
> [Muchas corrutinas a la vez](/cursos/kotlin/concurrencia/grupos-de-tareas.html): en Kotlin, con `map`, `async` y `awaitAll()`.
