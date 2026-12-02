---
titulo: "Proyecto: lista de tareas en la terminal"
resumen: "Juntas todo el módulo en un programa de verdad: una lista de tareas con menú, que guarda, completa y borra tareas, valida lo que escribe la persona y maneja los errores."
minutos: 20
orden: 30
---

Has llegado al final de Fundamentos. Es momento de comprobar que todo encaja en un programa **completo**, de los que se usan: una lista de tareas en la terminal. No hay nada nuevo en esta lección; todo lo que vas a ver ya lo conoces. La novedad es ver cómo se combina.

## Qué va a hacer

- Mostrar las tareas numeradas, con ✅ las completadas y ⬜ las pendientes.
- Un menú para **añadir**, **completar**, **borrar** y **salir**.
- No caerse nunca, escriba lo que escriba la persona: números que no existen, letras, líneas vacías.
- Al salir, un resumen: cuántas tareas completaste.

Así se verá una sesión:

```salida
📝 Mis tareas

No hay tareas. ¡A descansar!

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Comprar leche

1. ⬜ Comprar leche

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Estudiar Swift

1. ⬜ Comprar leche
2. ⬜ Estudiar Swift

1) Añadir  2) Completar  3) Borrar  4) Salir: 2
Número de la tarea: 2

1. ⬜ Comprar leche
2. ✅ Estudiar Swift

1) Añadir  2) Completar  3) Borrar  4) Salir: 3
Número de la tarea: 7
⚠️ Ese número no corresponde a ninguna tarea.

1. ⬜ Comprar leche
2. ✅ Estudiar Swift

1) Añadir  2) Completar  3) Borrar  4) Salir: 4
¡Hasta luego! Completaste 1 de 2.
```

## Planear antes de escribir

Antes de teclear, decide **dónde vivirán los datos** y **qué piezas** necesitas. Es la costumbre más útil que puedes adquirir.

**Los datos.** Dos arrays que van a la par: `tareas` guarda los textos y `hechas` guarda si cada una está completada. La tarea de la posición 0 de `tareas` corresponde al `Bool` de la posición 0 de `hechas`.

```swift
var tareas: [String] = []
var hechas: [Bool] = []
```

**Las piezas**, cada una en una función que recibe lo que necesita:

| Función | Qué hace | Lección |
| --- | --- | --- |
| `pedir(_:)` | Escribe una pregunta y devuelve lo que teclee la persona. | Pedir datos |
| `mostrar(_:_:)` | Imprime la lista numerada con sus marcas. | Recorrer arrays, `guard` |
| `elegirTarea(de:)` | Pide un número y lo convierte en un índice válido, o lanza un error. | Errores |
| `avisar(_:)` | Muestra un mensaje distinto para cada error. | `switch` |

Y el programa principal: un bucle con el menú.

## Pieza a pieza

**`pedir`** junta en una función las dos líneas que repetirías en cada pregunta. Si no hay nada que leer, devuelve `""`, y el menú lo tratará como "salir": así el bucle nunca se queda atrapado.

```swift
func pedir(_ pregunta: String) -> String {
    print(pregunta, terminator: "")
    return readLine() ?? ""
}
```

**`mostrar`** usa `guard` para despachar primero el caso de la lista vacía, y `enumerated()` para numerar. La marca se elige con el operador ternario (`condición ? siEsVerdad : siEsFalso`), que viste en "Varias condiciones":

```swift
func mostrar(_ tareas: [String], _ hechas: [Bool]) {
    guard !tareas.isEmpty else {
        print("No hay tareas. ¡A descansar!")
        return
    }
    for (i, tarea) in tareas.enumerated() {
        let marca = hechas[i] ? "✅" : "⬜"
        print("\(i + 1). \(marca) \(tarea)")
    }
}
```

**`elegirTarea`** es la que protege al programa del índice fuera de rango. Las personas cuentan desde 1 y los arrays desde 0: la función recibe "2" y devuelve `1`. Si no hay tareas o el número no vale, lanza un error tipado:

```swift
enum ErrorDeTarea: Error {
    case noHayTareas
    case numeroNoValido
}

func elegirTarea(de total: Int) throws(ErrorDeTarea) -> Int {
    guard total > 0 else {
        throw .noHayTareas
    }
    guard let numero = Int(pedir("Número de la tarea: ")), numero >= 1, numero <= total else {
        throw .numeroNoValido
    }
    return numero - 1
}
```

El segundo `guard` hace tres comprobaciones en una línea: que el texto sea un número, que no sea menor que 1 y que no pase del total.

**El menú** es un `while true` con un `switch`. ¿Recuerdas el aviso de la lección `break` y `continue`? Dentro de un `switch`, `break` sale del `switch`, no del bucle. Por eso el bucle lleva la etiqueta `menu:` y la opción de salir usa `break menu`.

## El programa completo

```swift title="tareas.swift"
enum ErrorDeTarea: Error {
    case noHayTareas
    case numeroNoValido
}

func pedir(_ pregunta: String) -> String {
    print(pregunta, terminator: "")
    return readLine() ?? ""
}

func mostrar(_ tareas: [String], _ hechas: [Bool]) {
    guard !tareas.isEmpty else {
        print("No hay tareas. ¡A descansar!")
        return
    }
    for (i, tarea) in tareas.enumerated() {
        let marca = hechas[i] ? "✅" : "⬜"
        print("\(i + 1). \(marca) \(tarea)")
    }
}

func elegirTarea(de total: Int) throws(ErrorDeTarea) -> Int {
    guard total > 0 else {
        throw .noHayTareas
    }
    guard let numero = Int(pedir("Número de la tarea: ")), numero >= 1, numero <= total else {
        throw .numeroNoValido
    }
    return numero - 1
}

func avisar(_ error: ErrorDeTarea) {
    switch error {
    case .noHayTareas:
        print("⚠️ Todavía no hay tareas.")
    case .numeroNoValido:
        print("⚠️ Ese número no corresponde a ninguna tarea.")
    }
}

var tareas: [String] = []
var hechas: [Bool] = []

print("📝 Mis tareas")

menu: while true {
    print()
    mostrar(tareas, hechas)
    print()

    switch pedir("1) Añadir  2) Completar  3) Borrar  4) Salir: ") {
    case "1":
        let texto = pedir("Nueva tarea: ")
        if texto.isEmpty {
            print("⚠️ La tarea no puede estar vacía.")
        } else {
            tareas.append(texto)
            hechas.append(false)
        }
    case "2":
        do {
            let i = try elegirTarea(de: tareas.count)
            hechas[i] = true
        } catch {
            avisar(error)
        }
    case "3":
        do {
            let i = try elegirTarea(de: tareas.count)
            let borrada = tareas.remove(at: i)
            hechas.remove(at: i)
            print("🗑️ Borrada: \(borrada)")
        } catch {
            avisar(error)
        }
    case "4", "":
        break menu
    default:
        print("⚠️ Opción no válida.")
    }
}

let completadas = hechas.count(where: { $0 })
print("¡Hasta luego! Completaste \(completadas) de \(tareas.count).")
```

<!-- entrada: 1\nComprar leche\n1\nEstudiar Swift\n2\n2\n3\n7\n4 -->
```salida
📝 Mis tareas

No hay tareas. ¡A descansar!

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Comprar leche

1. ⬜ Comprar leche

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Estudiar Swift

1. ⬜ Comprar leche
2. ⬜ Estudiar Swift

1) Añadir  2) Completar  3) Borrar  4) Salir: 2
Número de la tarea: 2

1. ⬜ Comprar leche
2. ✅ Estudiar Swift

1) Añadir  2) Completar  3) Borrar  4) Salir: 3
Número de la tarea: 7
⚠️ Ese número no corresponde a ninguna tarea.

1. ⬜ Comprar leche
2. ✅ Estudiar Swift

1) Añadir  2) Completar  3) Borrar  4) Salir: 4
¡Hasta luego! Completaste 1 de 2.
```

Guárdalo como `tareas.swift` en tu carpeta del módulo y ejecútalo con `swift -swift-version 6 tareas.swift`. Pruébalo con mala intención: letras en el menú, números negativos, completar cuando no hay tareas, pulsar <kbd>Intro</kbd> sin escribir nada. No debería caerse nunca.

## Repasa qué usaste

- **Constantes y variables, tipos**: `let`, `var`, `String`, `Int`, `Bool`.
- **Condiciones**: `if`, `switch` con varios valores por caso, operador ternario.
- **Opcionales**: `readLine() ?? ""`, `guard let`.
- **Bucles**: `while true` con etiqueta y `break`, `for-in` con `enumerated()`.
- **Colecciones**: arrays, `append`, `remove(at:)`, `count(where:)`.
- **Funciones y closures**: parámetros con y sin etiqueta, `{ $0 }`.
- **Errores**: `enum`, `throws(Tipo)`, `do`/`catch`.

## Un punto débil (a propósito)

Los dos arrays que van a la par funcionan, pero son frágiles: si un día añades una tarea a `tareas` y olvidas añadir su `false` a `hechas`, todo se descuadra y `hechas[i]` acabará fuera de rango. Lo natural sería que cada tarea **fuera una sola cosa** con su texto y su estado juntos. Para eso necesitas crear tus propios tipos, con `struct`. Es justo lo primero que verás en el módulo de programación orientada a objetos, y volverás a este proyecto para mejorarlo.

> [!ejercicio] Retos
>
> 1. Añade la opción "5) Desmarcar" para volver a poner una tarea como pendiente.
> 2. Añade la opción "Editar", que cambie el texto de una tarea.
> 3. No permitas tareas repetidas: si ya existe, avisa. Pista: `tareas.contains(…)`.
> 4. En el resumen final, lista las tareas que quedaron pendientes usando `filter` sobre los índices: `tareas.indices.filter { !hechas[$0] }`.
> 5. Rechaza también las tareas que solo tienen espacios. Pista: `texto.allSatisfy { $0 == " " }`.

> [!resumen] Fin del módulo
>
> Ya sabes escribir programas completos en Swift: guardar datos, decidir, repetir, organizar en funciones, trabajar con colecciones y manejar lo que puede salir mal, todo sin que el programa se caiga. Es la base de todo lo que viene. En el siguiente módulo aprenderás a crear tus propios tipos con `struct`, `class` y `enum`.

> [!nota] Esta lección en Kotlin
>
> [Proyecto: lista de tareas en la terminal](/cursos/kotlin/fundamentos/proyecto-lista-de-tareas.html): el mismo programa en Kotlin, con la misma salida.
