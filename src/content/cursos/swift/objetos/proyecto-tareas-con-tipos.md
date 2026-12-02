---
titulo: "Proyecto: la lista de tareas, ahora con tipos"
resumen: "Rehaces el proyecto de Fundamentos con todo el módulo: un `struct Tarea`, un `enum Prioridad`, un tipo `ListaDeTareas` que protege sus datos con `private(set)` y errores con mensaje propio. El mismo programa, más claro y más difícil de romper."
minutos: 22
orden: 14
---

Al final de Fundamentos escribiste una lista de tareas en la terminal, y te dejé un punto débil a propósito: dos arrays que iban a la par, `tareas` y `hechas`, que podían descuadrarse. Ahora tienes las herramientas para arreglarlo, y algo más. En este proyecto vas a **rehacer** aquel programa con tus propios tipos, y de paso añadirle prioridades.

No hay nada nuevo en esta lección. La novedad es ver cómo se combinan las piezas del módulo en un programa de verdad.

## Qué cambia

- Cada tarea es **una sola cosa**: un `struct Tarea` con su texto, su prioridad y su estado.
- Cada tarea tiene **prioridad** (🟢 baja, 🟡 media, 🔴 alta), con un `enum`.
- La lista es un **tipo propio**, `ListaDeTareas`, que guarda las tareas y es el **único** que puede cambiarlas.
- No se admiten tareas vacías ni **repetidas**.
- Al salir, muestra las pendientes **ordenadas por prioridad**.

## Planear: separar el modelo de la terminal

La gran idea de este proyecto es dividir el programa en dos partes que no se mezclan:

1. **El modelo**: los tipos que representan los datos y sus reglas (`Prioridad`, `Tarea`, `ListaDeTareas`, `ErrorDeLista`). No saben nada de la terminal: no imprimen ni leen nada.
2. **La terminal**: lo que habla con la persona (`pedir`, `mostrar` y el menú). No conoce las reglas: solo pide cosas al modelo y muestra lo que pasó.

¿Por qué? Porque el modelo se podrá reutilizar tal cual. Cuando llegues al módulo de SwiftUI, la terminal se sustituirá por pantallas con botones, pero `Tarea` y `ListaDeTareas` seguirán siendo los mismos. A esta separación se le llama separar **modelo** e **interfaz**, y la verás en todas las apps.

## Pieza a pieza

**La prioridad** es un `enum` con valor en bruto `Int` (lección de enumeraciones): así `Prioridad(rawValue: 3)` convierte lo que escribe la persona en `.alta`, o en `nil` si no existe. El `emoji` es una propiedad calculada con un `switch` que no necesita `default`.

**La tarea** es un `struct` (lección de tu primer tipo) con `hecha = false` por defecto, así que se crea con `Tarea(texto:prioridad:)`. Cómo se imprime va aparte, en una **extensión** que adopta `CustomStringConvertible` (lecciones de comparar e imprimir y de extensiones).

**Los errores** son un `enum` que adopta `Error`, como en Fundamentos, pero ahora cada caso sabe su propio mensaje gracias a una propiedad calculada `mensaje`. El texto del error vive junto al error, no repartido por el menú.

**La lista** es el corazón del modelo:

- `private(set) var tareas` (lección de control de acceso): desde fuera se puede leer y recorrer, pero no cambiar. Nadie puede hacer `lista.tareas.removeAll()` saltándose las reglas.
- `completadas` y `pendientesPorPrioridad` son propiedades calculadas (lección de propiedades): se calculan cada vez, así que nunca se desactualizan.
- `agregar`, `completar` y `borrar` son métodos `mutating` con `throws(ErrorDeLista)` (lección de métodos): comprueban las reglas con `guard` y lanzan el error que toca.
- `indice(de:)` es `private`: convierte el número que ve la persona (desde 1) en un índice del array (desde 0), y lo usan dos métodos. Es una herramienta interna; nadie de fuera necesita saber que existe.

Fíjate en `completar`: como `tareas[i]` es un struct dentro de un array, `tareas[i].hecha = true` cambia la tarea guardada en el array, no una copia (lección de valor y referencia). Funciona porque el método es `mutating`.

**La terminal** es casi la misma de Fundamentos. Dos detalles:

- `catch` muestra `error.mensaje` directamente. Como todo lo que hay dentro del `do` lanza `ErrorDeLista`, Swift sabe que `error` es de ese tipo, sin conversiones.
- Si la prioridad no es válida (o se deja en blanco), se usa `.media`: `Prioridad(rawValue: numero) ?? .media`.

## El programa completo

```swift title="tareas.swift"
// MARK: - Modelo

enum Prioridad: Int, CaseIterable {
    case baja = 1, media, alta

    var emoji: String {
        switch self {
        case .baja: "🟢"
        case .media: "🟡"
        case .alta: "🔴"
        }
    }
}

struct Tarea {
    let texto: String
    let prioridad: Prioridad
    var hecha = false
}

extension Tarea: CustomStringConvertible {
    var description: String {
        "\(hecha ? "✅" : "⬜") \(prioridad.emoji) \(texto)"
    }
}

enum ErrorDeLista: Error {
    case textoVacio
    case repetida
    case numeroNoValido

    var mensaje: String {
        switch self {
        case .textoVacio: "La tarea no puede estar vacía."
        case .repetida: "Esa tarea ya está en la lista."
        case .numeroNoValido: "Ese número no corresponde a ninguna tarea."
        }
    }
}

struct ListaDeTareas {
    private(set) var tareas: [Tarea] = []

    var completadas: Int {
        tareas.count(where: { $0.hecha })
    }

    var pendientesPorPrioridad: [Tarea] {
        tareas
            .filter { !$0.hecha }
            .sorted { $0.prioridad.rawValue > $1.prioridad.rawValue }
    }

    mutating func agregar(_ texto: String, prioridad: Prioridad) throws(ErrorDeLista) {
        guard !texto.isEmpty else { throw .textoVacio }
        guard !tareas.contains(where: { $0.texto == texto }) else { throw .repetida }
        tareas.append(Tarea(texto: texto, prioridad: prioridad))
    }

    mutating func completar(numero: Int) throws(ErrorDeLista) {
        let i = try indice(de: numero)
        tareas[i].hecha = true
    }

    mutating func borrar(numero: Int) throws(ErrorDeLista) -> Tarea {
        let i = try indice(de: numero)
        return tareas.remove(at: i)
    }

    private func indice(de numero: Int) throws(ErrorDeLista) -> Int {
        guard tareas.indices.contains(numero - 1) else { throw .numeroNoValido }
        return numero - 1
    }
}

// MARK: - Terminal

func pedir(_ pregunta: String) -> String {
    print(pregunta, terminator: "")
    return readLine() ?? ""
}

func mostrar(_ lista: ListaDeTareas) {
    guard !lista.tareas.isEmpty else {
        print("No hay tareas. ¡A descansar!")
        return
    }
    for (i, tarea) in lista.tareas.enumerated() {
        print("\(i + 1). \(tarea)")
    }
}

var lista = ListaDeTareas()

print("📝 Mis tareas")

menu: while true {
    print()
    mostrar(lista)
    print()

    do {
        switch pedir("1) Añadir  2) Completar  3) Borrar  4) Salir: ") {
        case "1":
            let texto = pedir("Nueva tarea: ")
            let numero = Int(pedir("Prioridad (1 baja, 2 media, 3 alta): ")) ?? 2
            try lista.agregar(texto, prioridad: Prioridad(rawValue: numero) ?? .media)
        case "2":
            try lista.completar(numero: Int(pedir("Número de la tarea: ")) ?? 0)
        case "3":
            let borrada = try lista.borrar(numero: Int(pedir("Número de la tarea: ")) ?? 0)
            print("🗑️ Borrada: \(borrada.texto)")
        case "4", "":
            break menu
        default:
            print("⚠️ Opción no válida.")
        }
    } catch {
        print("⚠️ \(error.mensaje)")
    }
}

print("¡Hasta luego! Completaste \(lista.completadas) de \(lista.tareas.count).")
let pendientes = lista.pendientesPorPrioridad
if pendientes.isEmpty {
    print("No quedó nada pendiente. 🎉")
} else {
    print("Pendientes por prioridad:")
    for tarea in pendientes {
        print("  \(tarea)")
    }
}
```

<!-- entrada: 1\nComprar leche\n2\n1\nPagar la luz\n3\n1\nRegar las plantas\n1\n2\n1\n3\n7\n4 -->
```salida
📝 Mis tareas

No hay tareas. ¡A descansar!

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Comprar leche
Prioridad (1 baja, 2 media, 3 alta): 2

1. ⬜ 🟡 Comprar leche

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Pagar la luz
Prioridad (1 baja, 2 media, 3 alta): 3

1. ⬜ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Regar las plantas
Prioridad (1 baja, 2 media, 3 alta): 1

1. ⬜ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz
3. ⬜ 🟢 Regar las plantas

1) Añadir  2) Completar  3) Borrar  4) Salir: 2
Número de la tarea: 1

1. ✅ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz
3. ⬜ 🟢 Regar las plantas

1) Añadir  2) Completar  3) Borrar  4) Salir: 3
Número de la tarea: 7
⚠️ Ese número no corresponde a ninguna tarea.

1. ✅ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz
3. ⬜ 🟢 Regar las plantas

1) Añadir  2) Completar  3) Borrar  4) Salir: 4
¡Hasta luego! Completaste 1 de 3.
Pendientes por prioridad:
  ⬜ 🔴 Pagar la luz
  ⬜ 🟢 Regar las plantas
```

Guárdalo como `tareas.swift` en `curso-swift/modulo-2` y ejecútalo con `swift -swift-version 6 tareas.swift`. Pruébalo con mala intención: letras en el menú, una tarea repetida, prioridad 9, completar cuando no hay tareas, pulsar <kbd>Intro</kbd> sin escribir nada. No debería caerse nunca.

## Antes y después

| Fundamentos | Ahora |
| --- | --- |
| Dos arrays a la par, `tareas` y `hechas` | Un array de `Tarea`: imposible que se descuadren |
| Cualquier línea del programa podía cambiar los arrays | Solo `ListaDeTareas` cambia las tareas (`private(set)`) |
| Los mensajes de error repartidos por el menú | Cada error sabe su mensaje |
| Las reglas mezcladas con `print` y `readLine` | Modelo y terminal separados |

El programa no es más corto, pero es más **claro** (cada cosa tiene su sitio y su nombre) y mucho más difícil de romper al añadirle funciones.

## Repasa qué usaste

- **Structs**: `Tarea` con valor por defecto, inicializador automático, métodos `mutating`.
- **Enums**: con valor en bruto (`Prioridad`), con `switch` exhaustivo, que adoptan `Error`.
- **Propiedades calculadas**: `emoji`, `mensaje`, `description`, `completadas`.
- **Protocolos y extensiones**: `CustomStringConvertible` adoptado en una extensión.
- **Control de acceso**: `private(set)` y un método `private`.
- **Errores tipados**: `throws(ErrorDeLista)` y `catch` con el tipo ya conocido.

> [!ejercicio] Retos
>
> 1. Añade la opción "5) Desmarcar" con un método `desmarcar(numero:)` en `ListaDeTareas`.
> 2. Añade a `Tarea` un método `mutating func alternar()` y úsalo para que "Completar" marque y desmarque.
> 3. Haz que `ListaDeTareas` rechace tareas repetidas **sin importar mayúsculas**: "comprar leche" y "Comprar leche" son la misma.
> 4. Añade la opción "Cambiar prioridad", que pida el número de la tarea y la nueva prioridad. Pista: `prioridad` es `let`; ¿qué tienes que cambiar y por qué?
> 5. Haz que `Tarea` adopte `Equatable` y escribe una prueba rápida al final del programa: crea dos tareas iguales y comprueba con `==` que lo son.

> [!resumen] Fin del módulo
>
> Ya sabes crear tus propios tipos en Swift: structs para los datos, enums para las opciones (con o sin datos asociados), clases cuando hace falta compartir, protocolos para describir capacidades, extensiones para organizarlos, control de acceso para protegerlos y genéricos para no repetirte. En el siguiente módulo aprenderás algo que toda app necesita: hacer varias cosas a la vez sin que la pantalla se congele, con **concurrencia** (`async`/`await`).

> [!nota] Esta lección en Kotlin
>
> [Proyecto: la lista de tareas, ahora con tipos](/cursos/kotlin/objetos/proyecto-tareas-con-tipos.html): el mismo programa en Kotlin, con la misma salida.
