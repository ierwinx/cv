---
titulo: "Proyecto: un gestor de descargas"
resumen: "Juntas todo el módulo en un programa: cinco descargas a la vez con un grupo de tareas, un tiempo límite que cancela la lenta, errores que no frenan a las demás, un actor que lleva la cuenta compartida y resultados que se muestran desde el actor principal según llegan."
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

1. **El modelo**: los datos. Qué es un archivo, qué errores pueden pasar, qué resultado da cada descarga y las estadísticas compartidas.
2. **Las descargas**: el trabajo asíncrono. Descargar, con tiempo límite, y convertir cualquier error en un resultado.
3. **La pantalla**: lanzar las descargas, mostrar los resultados según llegan y el resumen final.

## Pieza a pieza

**`Archivo`** es un struct con el nombre y el número de partes. Su propiedad `fallaEnLaParte` solo sirve para la simulación: es un opcional que vale `nil` salvo en `roto.jpg`. Como tiene valor por defecto, el inicializador automático permite omitirla. `kbPorParte` es una constante `static`, compartida por todo el tipo (lección de propiedades). Y como `Archivo` es un struct con propiedades `Sendable`, también es `Sendable`: se puede pasar a cada tarea sin peligro (lección de datos compartidos).

**`Resultado`** es un enum con datos asociados (lección de enumeraciones con datos): cada descarga termina **siempre** en un resultado, completado o fallido, nunca en un error. Así, un fallo no tumba al grupo entero (lección de errores en código asíncrono).

**`Estadisticas`** es un **actor** (lección de datos compartidos): las cinco descargas suman sus KB **a la vez** al mismo contador, así que hay que protegerlo. Cada suma se hace con `await estadisticas.sumar(…)`, esperando turno en la ventanilla.

**`descargar`** recorre las partes con `try await Task.sleep`. Con `try`, sin interrogación: si la tarea se cancela, el error de cancelación sube y la descarga se detiene en el acto (lección de cancelar tareas). En la parte indicada, lanza `servidorCaido`.

**`descargarConLimite`** es el patrón de la carrera de la lección de cancelar: un grupo con la descarga y un temporizador de 1,5 segundos. `grupo.next()` se queda con el primero que termine, y el `defer` cancela al otro.

**`intentarDescarga`** convierte todo en un `Resultado`: los dos errores conocidos se atrapan por separado, cada uno con su motivo, y el último `catch` cubre cualquier otro (por ejemplo, una cancelación).

**`mostrar`** está marcada con `@MainActor` (lección del hilo principal): es la que "dibuja la pantalla", y solo debe ejecutarse en el actor principal.

**La parte principal** corre en el actor principal. Lanza un grupo de tareas con una por archivo (lección de grupos) y recorre los resultados con `for await`, que los entrega **en el orden en que terminan**. Las variables `numero` y `completados` son locales del grupo y solo las cambia el bucle `for await`, que recibe los resultados de uno en uno: no hay nada compartido entre tareas. Desde aquí, `mostrar` se llama sin `await`, porque ya estamos en el actor principal. El grupo devuelve cuántas descargas se completaron.

Para el tiempo, `reloj.now - inicio` da un `Duration`, y dividirlo entre `.milliseconds(100)` dice cuántas décimas de segundo caben en él. Con `/ 10` y `% 10` se separan los segundos de las décimas, para escribirlos con coma.

## El programa completo

```swift title="descargas.swift"
// MARK: - Modelo

struct Archivo {
    static let kbPorParte = 100

    let nombre: String
    let partes: Int
    var fallaEnLaParte: Int? = nil   // solo para la simulación
}

enum ErrorDeDescarga: Error {
    case servidorCaido
    case tiempoAgotado
}

enum Resultado {
    case completado(nombre: String, kb: Int)
    case fallido(nombre: String, motivo: String)
}

actor Estadisticas {
    private(set) var kbDescargados = 0

    func sumar(_ kb: Int) {
        kbDescargados += kb
    }
}

// MARK: - Descargas (simuladas)

func descargar(_ archivo: Archivo, estadisticas: Estadisticas) async throws -> Int {
    for parte in 1...archivo.partes {
        try await Task.sleep(for: .milliseconds(200))
        if parte == archivo.fallaEnLaParte {
            throw ErrorDeDescarga.servidorCaido
        }
        await estadisticas.sumar(Archivo.kbPorParte)
    }
    return archivo.partes * Archivo.kbPorParte
}

func descargarConLimite(_ archivo: Archivo, estadisticas: Estadisticas) async throws -> Int {
    try await withThrowingTaskGroup(of: Int.self) { grupo in
        defer { grupo.cancelAll() }

        grupo.addTask {
            try await descargar(archivo, estadisticas: estadisticas)
        }
        grupo.addTask {
            try await Task.sleep(for: .milliseconds(1500))
            throw ErrorDeDescarga.tiempoAgotado
        }

        guard let kb = try await grupo.next() else {
            throw ErrorDeDescarga.tiempoAgotado
        }
        return kb
    }
}

func intentarDescarga(_ archivo: Archivo, estadisticas: Estadisticas) async -> Resultado {
    do {
        let kb = try await descargarConLimite(archivo, estadisticas: estadisticas)
        return .completado(nombre: archivo.nombre, kb: kb)
    } catch ErrorDeDescarga.servidorCaido {
        return .fallido(nombre: archivo.nombre, motivo: "el servidor no responde")
    } catch ErrorDeDescarga.tiempoAgotado {
        return .fallido(nombre: archivo.nombre, motivo: "tardó demasiado")
    } catch {
        return .fallido(nombre: archivo.nombre, motivo: "cancelada")
    }
}

// MARK: - Pantalla

@MainActor
func mostrar(_ resultado: Resultado, numero: Int, de total: Int) {
    switch resultado {
    case .completado(let nombre, let kb):
        print("[\(numero)/\(total)] ✅ \(nombre) (\(kb) KB)")
    case .fallido(let nombre, let motivo):
        print("[\(numero)/\(total)] ❌ \(nombre): \(motivo)")
    }
}

let archivos = [
    Archivo(nombre: "playa.jpg", partes: 3),
    Archivo(nombre: "montaña.jpg", partes: 5),
    Archivo(nombre: "ciudad.jpg", partes: 2),
    Archivo(nombre: "roto.jpg", partes: 6, fallaEnLaParte: 4),
    Archivo(nombre: "lento.jpg", partes: 12),
]

let estadisticas = Estadisticas()
let reloj = ContinuousClock()
let inicio = reloj.now

print("⬇️  Descargando \(archivos.count) archivos a la vez…")

let completados = await withTaskGroup(of: Resultado.self) { grupo in
    for archivo in archivos {
        grupo.addTask {
            await intentarDescarga(archivo, estadisticas: estadisticas)
        }
    }

    var numero = 0
    var completados = 0
    for await resultado in grupo {
        numero += 1
        if case .completado = resultado {
            completados += 1
        }
        mostrar(resultado, numero: numero, de: archivos.count)
    }
    return completados
}

let decimas = Int((reloj.now - inicio) / .milliseconds(100))
let kbTotales = await estadisticas.kbDescargados

print()
print("Completados: \(completados) de \(archivos.count)")
print("Tiempo: \(decimas / 10),\(decimas % 10) s")
print("Descargados: \(kbTotales) KB")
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

Guárdalo como `descargas.swift` en `curso-swift/modulo-3` y ejecútalo con `swift -swift-version 6 descargas.swift`. Verás aparecer los resultados uno a uno, cada uno en su momento.

## Segundo a segundo

| Segundo | Qué pasa |
| --- | --- |
| 0,0 | Empiezan las cinco descargas a la vez. |
| 0,4 | `ciudad.jpg` (2 partes) termina: `[1/5]`. |
| 0,6 | `playa.jpg` (3 partes) termina: `[2/5]`. |
| 0,8 | `roto.jpg` falla al llegar a su parte 4: `[3/5]`. Las demás siguen como si nada. |
| 1,0 | `montaña.jpg` (5 partes) termina: `[4/5]`. |
| 1,5 | El temporizador de `lento.jpg` gana la carrera: se cancela su descarga, que llevaba 7 de sus 12 partes: `[5/5]`. |

Una por una, las cuatro primeras habrían tardado 0,4 + 0,6 + 0,8 + 1,0 = 2,8 segundos, más lo que se dejara esperar a la lenta. A la vez, todo termina en lo que dura el tiempo límite: **1,5 segundos**.

¿Y los 2000 KB? Las completadas suman 200 + 300 + 500 = 1000 KB. Pero `roto.jpg` llegó a bajar 3 partes (300 KB) antes de fallar, y `lento.jpg`, 7 partes (700 KB) antes de cancelarse. El actor lo ha contado todo, parte a parte, sin perder ninguna suma.

## Repasa qué usaste

- **Funciones asíncronas**: `async`, `await`, `Task.sleep`.
- **Grupos de tareas**: `withTaskGroup` con `for await` para los resultados según llegan, y `withThrowingTaskGroup` para la carrera del tiempo límite.
- **Errores**: `async throws`, `try await`, `do`/`catch` por casos, y un resultado que nunca falla para que una descarga no tumbe a las demás.
- **Cancelación**: `cancelAll()`, `defer` y `try` (no `try?`) para que la cancelación se propague.
- **Actor principal**: `@MainActor` para la pantalla.
- **Datos compartidos**: un `actor` para el contador, y tipos `Sendable` (structs y enums) que viajan entre tareas.

> [!ejercicio] Retos
>
> 1. Añade un sexto archivo, `video.mp4`, de 7 partes. Antes de ejecutarlo, predice en qué posición aparece y si llega a tiempo.
> 2. Cambia el tiempo límite a 3 segundos. ¿Qué pasa con `lento.jpg`? ¿Cuántos KB se descargan en total ahora?
> 3. Añade al resumen cuántos KB se desperdiciaron en descargas que no terminaron (pista: suma los KB de los resultados completados y réstalos del total).
> 4. Simula el botón "Cancelar todo": lanza el grupo dentro de un `Task`, cancélalo al segundo y medio de empezar, y comprueba qué motivo muestra cada descarga pendiente.
> 5. Haz que `descargar` informe de su progreso: que devuelva una `AsyncStream<Int>` con el porcentaje de cada parte (lección de secuencias asíncronas) y muestra el progreso de `montaña.jpg`.

> [!resumen] Fin del módulo
>
> Ya sabes escribir código concurrente en Swift: esperar sin bloquear con `async` y `await`, hacer varias cosas a la vez con `async let`, tareas y grupos, manejar los errores y cancelar lo que sobra, mantener libre el actor principal con `@concurrent`, compartir datos de forma segura con actores y recibir valores que llegan poco a poco con secuencias asíncronas. Y todo ello comprobado por el compilador. En el siguiente módulo empezarás a construir apps de verdad con **SwiftUI**, donde todo esto entra en juego en cada pantalla.

> [!nota] Esta lección en Kotlin
>
> [Proyecto: un gestor de descargas](/cursos/kotlin/concurrencia/proyecto-gestor-de-descargas.html): el mismo programa en Kotlin, con la misma salida.
