---
titulo: "Navegar entre pantallas"
resumen: "Pasar de una lista a su detalle con `NavigationStack`, `NavigationLink(value:)` y `.navigationDestination`; poner títulos y botones en la barra con `.navigationTitle` y `.toolbar`; y navegar desde código con una ruta (`path`) que es un simple array."
minutos: 18
orden: 9
---

Casi ninguna app cabe en una sola pantalla. Tocas un correo y se abre; tocas un ajuste y entras en él; arriba aparece un botón para volver. Esa forma de moverse, de una lista a su detalle y de vuelta, se llama **navegación en pila**: cada pantalla nueva se pone **encima** de la anterior, y al volver se quita.

En esta lección harás un libro de recetas: una lista de recetas y, al tocar una, la pantalla con sus pasos.

## Los datos

```swift
struct Receta: Identifiable, Hashable {
    let id = UUID()
    let nombre: String
    let emoji: String
    let minutos: Int
    let pasos: [String]
}
```

Además de `Identifiable`, para la lista, `Receta` adopta **`Hashable`**, el protocolo que conociste en la lección de [comparar e imprimir](/cursos/swift/objetos/comparar-e-imprimir.html). La navegación necesita poder comparar y guardar los valores a los que se navega, y `Hashable` se lo permite. Como todas las propiedades de `Receta` ya son `Hashable`, no tienes que escribir nada más: Swift lo genera solo.

## La lista y el detalle

```swift title="LibroDeRecetas.swift"
import SwiftUI

struct Receta: Identifiable, Hashable {
    let id = UUID()
    let nombre: String
    let emoji: String
    let minutos: Int
    let pasos: [String]
}

extension Receta {
    static let ejemplos = [
        Receta(nombre: "Café de olla", emoji: "☕", minutos: 15, pasos: [
            "Hierve el agua con la canela y el piloncillo.",
            "Añade el café y apaga el fuego.",
            "Deja reposar 5 minutos y cuela.",
        ]),
        Receta(nombre: "Guacamole", emoji: "🥑", minutos: 10, pasos: [
            "Machaca los aguacates.",
            "Pica cebolla, jitomate, chile y cilantro.",
            "Mezcla todo con sal y limón.",
        ]),
        Receta(nombre: "Quesadillas", emoji: "🌮", minutos: 8, pasos: [
            "Calienta las tortillas en el comal.",
            "Pon queso encima y dóblalas.",
            "Déjalas hasta que el queso se derrita.",
        ]),
    ]
}

struct LibroDeRecetas: View {
    @State private var ruta: [Receta] = []

    var body: some View {
        NavigationStack(path: $ruta) {
            List(Receta.ejemplos) { receta in
                NavigationLink(value: receta) {
                    HStack {
                        Text(receta.emoji)
                        Text(receta.nombre)
                        Spacer()
                        Text("\(receta.minutos) min")
                            .foregroundStyle(.secondary)
                    }
                }
            }
            .navigationTitle("Recetas")
            .navigationDestination(for: Receta.self) { receta in
                DetalleDeReceta(receta: receta)
            }
            .toolbar {
                Button("Sorpréndeme", systemImage: "dice") {
                    if let receta = Receta.ejemplos.randomElement() {
                        ruta.append(receta)
                    }
                }
            }
        }
    }
}

struct DetalleDeReceta: View {
    let receta: Receta

    var body: some View {
        List {
            Section("Pasos") {
                ForEach(Array(receta.pasos.enumerated()), id: \.offset) { numero, paso in
                    Text("\(numero + 1). \(paso)")
                }
            }
            Section {
                Text("Listo en \(receta.minutos) minutos \(receta.emoji)")
            }
        }
        .navigationTitle(receta.nombre)
    }
}

#Preview {
    LibroDeRecetas()
}
```

En el lienzo, toca una receta: la pantalla de detalle entra deslizándose desde la derecha, con un botón **< Recetas** arriba para volver. También puedes volver deslizando el dedo desde el borde izquierdo.

## Pieza a pieza

**`NavigationStack`** es el contenedor de la navegación. Envuelve la primera pantalla y le da una **barra de navegación** arriba, donde van el título, el botón de volver y los botones que añadas. Se pone una sola vez, en la pantalla raíz; las pantallas de detalle no llevan otro.

**`NavigationLink(value: receta) { … }`** es una fila que se puede tocar. Lo de dentro de las llaves es lo que se ve; `value` es **a qué** se navega al tocarla. En una lista, SwiftUI le añade solo la flecha `>` de la derecha.

**`.navigationDestination(for: Receta.self) { receta in … }`** dice **cómo** se muestra ese valor: "cuando se navegue a una `Receta`, enséñala con `DetalleDeReceta`". Separar el qué del cómo tiene una ventaja: cualquier enlace de la app que lleve a una receta usará la misma pantalla. Va dentro del `NavigationStack`, normalmente en la pantalla raíz.

**`.navigationTitle("Recetas")`** pone el título en la barra. En el iPhone, el título de la pantalla raíz se ve grande y se encoge al desplazarte; en el detalle, se ve pequeño y centrado.

**`List(Receta.ejemplos) { … }`** es una forma corta de `List { ForEach(Receta.ejemplos) { … } }`, para cuando la lista solo tiene filas de un array.

**`Section("Pasos") { … }`** agrupa filas de una lista bajo un título. Una `Section` sin título solo las separa del resto.

**`Array(receta.pasos.enumerated())`** da cada paso junto a su posición, como en Fundamentos. Como dos pasos podrían tener el mismo texto, la identidad de cada fila es su posición (`id: \.offset`). Aquí sí vale, porque los pasos de una receta nunca cambian de sitio.

**`static let ejemplos`**, en una extensión, guarda datos de ejemplo dentro del propio tipo: `Receta.ejemplos`. Es una costumbre muy útil para los `#Preview`.

## La barra de herramientas

```swift
.toolbar {
    Button("Sorpréndeme", systemImage: "dice") { … }
}
```

`.toolbar` añade botones a la barra de navegación. En el iPhone, un botón con icono muestra solo el icono, arriba a la derecha; en el Mac, aparece en la barra de la ventana. El texto se sigue usando: es lo que lee VoiceOver.

## Navegar desde código: la ruta

Aquí está lo mejor. La pila de pantallas no es nada misterioso: es **un array**.

```swift
@State private var ruta: [Receta] = []

NavigationStack(path: $ruta) { … }
```

- `ruta` guarda los valores de las pantallas que hay encima de la raíz. Vacía, solo se ve la lista. Con una receta, se ve su detalle.
- `NavigationStack(path: $ruta)` enlaza la pila con ese array (un *binding*, como el de los controles). Cuando tocas un `NavigationLink`, SwiftUI añade el valor a `ruta`; cuando vuelves, lo quita.
- Y funciona al revés: si **tú** cambias `ruta`, la pantalla te sigue. El botón **Sorpréndeme** añade una receta al azar con `ruta.append(…)`, y su detalle aparece como si la hubieras tocado.

Así, navegar desde código es cambiar un array: `ruta.append(x)` para ir, `ruta.removeLast()` para volver una pantalla, `ruta.removeAll()` para volver al principio.

> [!consejo] ¿Siempre hace falta la ruta?
>
> No. Si solo navegas tocando enlaces, basta con `NavigationStack { … }`, sin `path`. Añade la ruta cuando necesites navegar desde código: un botón, una notificación que abre una receta concreta, un "volver al inicio".

> [!resumen] En resumen
>
> `NavigationStack` envuelve la pantalla raíz y le da una barra de navegación. `NavigationLink(value:)` navega a un valor (que debe ser `Hashable`), y `.navigationDestination(for:)` dice qué pantalla muestra ese tipo de valor. `.navigationTitle` pone el título y `.toolbar` añade botones a la barra. Con `NavigationStack(path: $ruta)`, la pila es un array: añadir un valor abre su pantalla y quitarlo vuelve atrás. `Section` agrupa las filas de una lista.

> [!ejercicio] Practica
>
> 1. Añade una cuarta receta a los ejemplos.
> 2. En `DetalleDeReceta`, añade una sección "Prueba también" con un `NavigationLink(value:)` a cada una de las **otras** recetas. ¿Qué pasa al tocar una? ¿Y al volver?
> 3. Haz que el botón **Sorpréndeme** nunca elija una receta que ya está abierta encima. Pista: `Receta.ejemplos.filter { !ruta.contains($0) }`.
> 4. Añade a la barra del detalle un botón con el icono `heart` que, de momento, solo haga `print("Favorita")`.

> [!nota] Esta lección en Kotlin
>
> [Navegar entre pantallas](/cursos/kotlin/interfaces/navegacion.html): el mismo libro de recetas con Navigation 3, donde la pila también es una lista que controlas tú, y la barra de arriba es un `TopAppBar`.
