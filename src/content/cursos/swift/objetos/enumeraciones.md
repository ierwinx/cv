---
titulo: "Enumeraciones: enum"
resumen: "Tipos con una lista cerrada de valores posibles: declarar un `enum`, usarlo con `switch` sin `default`, darle valores crudos con `rawValue`, recorrer todos sus casos con `CaseIterable` y añadirle propiedades y métodos."
minutos: 13
orden: 7
---

Imagina que quieres dar una prioridad a cada tarea: baja, media o alta. Podrías guardarla como un `String`… pero entonces nada impide escribir `"Alta"`, `"ALTA"` o `"altísima"`, y el programa no sabría qué hacer con ellas. Cuando un dato solo puede tomar **unos pocos valores conocidos**, lo correcto es un tipo que solo admita esos valores. Eso es una **enumeración**.

Ya usaste una sin profundizar, para los errores: `enum ErrorDeRetiro: Error { … }`. Ahora vas a ver todo lo que pueden hacer.

## Declarar un `enum`

```swift title="prioridad.swift"
enum Prioridad {
    case baja
    case media
    case alta
}

var urgencia = Prioridad.media
print(urgencia)

urgencia = .alta
print(urgencia)
```

```salida
media
alta
```

- `enum Prioridad` crea un tipo nuevo, como `struct`.
- Cada `case` es uno de sus valores posibles. No hay más: una `Prioridad` es siempre `baja`, `media` o `alta`. (Puedes escribirlos en una línea: `case baja, media, alta`.)
- La primera vez escribes `Prioridad.media`. Después, cuando Swift ya sabe que `urgencia` es una `Prioridad`, basta con **`.alta`**: el punto inicial significa "un caso del tipo que toca".

Los casos se escriben en `lowerCamelCase`, como las variables.

## Con `switch`, sin `default`

Aquí es donde los `enum` brillan. Un `switch` sobre un `enum` puede cubrir todos sus casos uno por uno, y entonces **no necesita `default`**:

```swift title="switch.swift"
enum Prioridad {
    case baja, media, alta
}

func emoji(de prioridad: Prioridad) -> String {
    switch prioridad {
    case .baja: "🟢"
    case .media: "🟡"
    case .alta: "🔴"
    }
}

print(emoji(de: .alta))
```

```salida
🔴
```

Y aquí está la ventaja escondida: si el día de mañana añades `case urgente` al `enum`, Swift marcará como error **todos los `switch`** que no lo contemplan (`switch must be exhaustive`). El compilador te lleva de la mano a cada sitio que hay que actualizar. Con un `default`, en cambio, el caso nuevo caería ahí en silencio. Por eso, con tus propios `enum`, evita el `default` siempre que puedas.

## Propiedades y métodos

Un `enum` puede tener propiedades calculadas y métodos, como un `struct`. Así, todo lo que tiene que ver con la prioridad vive dentro de la prioridad:

```swift title="con-propiedades.swift"
enum Prioridad {
    case baja, media, alta

    var emoji: String {
        switch self {
        case .baja: "🟢"
        case .media: "🟡"
        case .alta: "🔴"
        }
    }
}

let p = Prioridad.baja
print("\(p.emoji) \(p)")
```

```salida
🟢 baja
```

Dentro del `enum`, `self` es el caso concreto sobre el que se pregunta.

## Valores crudos: `rawValue`

A veces cada caso tiene que corresponder a un valor fijo: un número para guardarlo, un texto para mostrarlo. Se indica el tipo tras el nombre y Swift asigna o tú escribes cada **valor crudo** (*raw value*):

```swift title="raw-value.swift"
enum Prioridad: Int {
    case baja = 1
    case media = 2
    case alta = 3
}

print(Prioridad.alta.rawValue)

if let leida = Prioridad(rawValue: 2) {
    print(leida)
}
print(Prioridad(rawValue: 9) == nil)
```

```salida
3
media
true
```

- `.rawValue` da el valor crudo de un caso.
- `Prioridad(rawValue: 2)` hace el camino inverso. Es un `init?` como los de la lección de inicializadores: si no hay caso con ese valor, devuelve `nil`. Perfecto para convertir lo que escribe una persona o lo que se lee de un archivo.

Con `String` como tipo crudo, si no escribes los valores, cada caso usa su propio nombre: `enum Talla: String { case chica, grande }` tiene `Talla.chica.rawValue == "chica"`.

## Todos los casos: `CaseIterable`

Adoptando `CaseIterable`, Swift crea `allCases`, un array con todos los casos en orden. Ideal para menús:

```swift title="todos.swift"
enum Prioridad: Int, CaseIterable {
    case baja = 1, media, alta
}

for prioridad in Prioridad.allCases {
    print("\(prioridad.rawValue)) \(prioridad)")
}
```

```salida
1) baja
2) media
3) alta
```

(Con `Int`, si das valor al primero, los siguientes van sumando 1.)

## En tus tipos

Un `enum` es un tipo como cualquier otro, así que puede ser una propiedad:

```swift title="tarea.swift"
enum Prioridad: Int, CaseIterable {
    case baja = 1, media, alta
}

struct Tarea {
    var texto: String
    var prioridad = Prioridad.media
}

let tareas = [
    Tarea(texto: "Regar las plantas", prioridad: .baja),
    Tarea(texto: "Pagar la luz", prioridad: .alta),
    Tarea(texto: "Comprar leche"),
]

for tarea in tareas.sorted(by: { $0.prioridad.rawValue > $1.prioridad.rawValue }) {
    print("\(tarea.prioridad): \(tarea.texto)")
}
```

```salida
alta: Pagar la luz
media: Comprar leche
baja: Regar las plantas
```

> [!resumen] En resumen
>
> Un `enum` es un tipo con una lista cerrada de casos (`case baja, media, alta`). Cuando el tipo se conoce, se escribe `.alta`. Un `switch` que cubre todos los casos no necesita `default`, y Swift avisa si añades un caso y falta tratarlo. Los `enum` pueden tener propiedades y métodos (`self` es el caso). Con `: Int` o `: String` cada caso tiene un `rawValue`, y `Tipo(rawValue:)` devuelve el caso o `nil`. `CaseIterable` da `allCases`.

> [!ejercicio] Practica
>
> 1. Crea un `enum DiaDeLaSemana: CaseIterable` y una propiedad calculada `esFinDeSemana`.
> 2. Crea un `enum Moneda: String` con `mxn`, `usd` y `eur`, y una propiedad `simbolo`. Pide a la persona una moneda y conviértela con `Moneda(rawValue:)`.
> 3. Añade un `case urgente` a `Prioridad` en el ejemplo de `emoji` y lee el error del `switch`.
> 4. Crea un `enum Operacion` con `suma`, `resta`, `multiplicacion` y `division`, y un método `aplicar(_ a: Double, _ b: Double) -> Double`.

> [!nota] Esta lección en Kotlin
>
> [Enumeraciones: enum class](/cursos/kotlin/objetos/enumeraciones.html): `enum class`, `entries` y propiedades en el constructor.
