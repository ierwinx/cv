---
titulo: "Casillas, opciones y menús"
resumen: "Elegir varias cosas con `Toggle` (y uno que las marca todas con `Toggle(sources:)`), una de varias con `Picker` en sus estilos `.inline` y `.menu`, contar con `Stepper` y agrupar acciones en un `Menu`. Y por qué el iPhone no tiene casillas ni botones de opción."
minutos: 16
orden: 2
---

En el formulario del café elegías **una** opción con botones segmentados y decías **sí o no** con un interruptor. Pero muchas veces hace falta otra cosa: marcar **varias** opciones de una lista, elegir **una de muchas** sin que ocupen toda la pantalla, sumar de uno en uno o guardar acciones en un menú. En esta lección harás el pedido de una pizza con todo eso.

## La pizza

```swift title="PedidoDePizza.swift"
import SwiftUI

enum TamanoDePizza: String, CaseIterable, Identifiable {
    case individual = "Individual"
    case mediana = "Mediana"
    case familiar = "Familiar"

    var id: Self { self }

    var precio: Int {
        switch self {
        case .individual: 90
        case .mediana: 150
        case .familiar: 220
        }
    }
}

enum Masa: String, CaseIterable, Identifiable {
    case delgada = "Delgada"
    case tradicional = "Tradicional"
    case rellena = "Orilla rellena"

    var id: Self { self }
}

struct Extra: Identifiable {
    let nombre: String
    var incluido = false

    var id: String { nombre }
}

struct PedidoDePizza: View {
    @State private var tamano = TamanoDePizza.mediana
    @State private var masa = Masa.tradicional
    @State private var extras = [
        Extra(nombre: "Champiñones"),
        Extra(nombre: "Aceitunas"),
        Extra(nombre: "Pimiento", incluido: true)
    ]
    @State private var cantidad = 1

    private var total: Int {
        let conExtras = tamano.precio + extras.filter(\.incluido).count * 15
        return conExtras * cantidad
    }

    var body: some View {
        NavigationStack {
            Form {
                Picker("Tamaño", selection: $tamano) {
                    ForEach(TamanoDePizza.allCases) { opcion in
                        Text("\(opcion.rawValue) ($\(opcion.precio))").tag(opcion)
                    }
                }
                .pickerStyle(.menu)

                Section("Masa") {
                    Picker("Masa", selection: $masa) {
                        ForEach(Masa.allCases) { opcion in
                            Text(opcion.rawValue).tag(opcion)
                        }
                    }
                    .pickerStyle(.inline)
                    .labelsHidden()
                }

                Section("Ingredientes extra ($15 c/u)") {
                    Toggle("Todos", sources: $extras, isOn: \.incluido)
                    ForEach($extras) { $extra in
                        Toggle(extra.nombre, isOn: $extra.incluido)
                    }
                }

                Section {
                    Stepper("Pizzas: \(cantidad)", value: $cantidad, in: 1...10)
                    Button("Pedir por $\(total)") {
                        // Aquí enviarías el pedido.
                    }
                }
            }
            .navigationTitle("Tu pizza")
            .toolbar {
                Menu("Más opciones", systemImage: "ellipsis.circle") {
                    Button("Lo de siempre", systemImage: "star") {
                        tamano = .familiar
                        masa = .delgada
                    }
                    Divider()
                    Button("Empezar de nuevo", systemImage: "arrow.counterclockwise", role: .destructive) {
                        empezarDeNuevo()
                    }
                }
            }
        }
    }

    private func empezarDeNuevo() {
        tamano = .mediana
        masa = .tradicional
        for indice in extras.indices {
            extras[indice].incluido = false
        }
        cantidad = 1
    }
}

#Preview {
    PedidoDePizza()
}
```

Pruébalo en el lienzo del iPhone y cambia después el destino a **My Mac** (en la barra de arriba del lienzo, o ejecutando la app en el Mac). Verás que la misma vista se dibuja distinta en cada sistema. Ahora, pieza a pieza.

## Varias opciones: un `Toggle` por cada una

En el iPhone, para marcar varias opciones de una lista se usa un **interruptor** por opción. El iPhone **no tiene casillas de verificación**: es una decisión de diseño de Apple, y las apps que las dibujan a mano se ven extrañas. En el Mac, en cambio, los mismos `Toggle` se dibujan **solos** como casillas, porque ahí sí son lo normal. No tienes que hacer nada: SwiftUI adapta cada control a cada sistema.

> [!nota] Casillas a propósito
>
> En el Mac puedes pedir la casilla explícitamente con `.toggleStyle(.checkbox)`. Ese estilo no existe en iOS, así que tendrías que ponerlo entre `#if os(macOS)` y `#endif`, como viste en la lección anterior.

Los extras son un *array* de `Extra`, cada uno con su `incluido`. Para hacer un interruptor por extra, el `ForEach` recorre **`$extras`**, con `$`:

```swift
ForEach($extras) { $extra in
    Toggle(extra.nombre, isOn: $extra.incluido)
}
```

Si recorres `$extras`, cada vuelta te da un *binding* a un elemento, que se escribe `$extra`. Dentro, `extra` es el valor (para leer el nombre) y `$extra.incluido` es un *binding* a su propiedad, que es justo lo que pide el `Toggle`. Al tocarlo, cambia ese elemento del *array*, dentro del `@State`.

## Marcar todas: `Toggle(sources:)`

```swift
Toggle("Todos", sources: $extras, isOn: \.incluido)
```

Un interruptor que **resume** a los demás. En lugar de un `Bool`, recibe una colección (`sources`) y la ruta a la propiedad de cada elemento (`\.incluido`, una *key path* como las que usaste con `filter(\.hecha)`):

- Si todos están encendidos, se ve encendido. Si ninguno, apagado.
- Si hay de todo, está en un **tercer estado**, mixto: en el Mac, la casilla muestra un guion.
- Al tocarlo, enciende o apaga **todos** a la vez.

## Una de varias: `Picker` y sus estilos

Ya usaste `Picker` con `.pickerStyle(.segmented)`. Cambiando solo el estilo, el mismo `Picker` se ve de otra forma:

| Estilo | Cómo se ve | Para qué |
| --- | --- | --- |
| `.segmented` | Botones pegados | 2 a 4 opciones cortas |
| `.menu` | El valor elegido; al tocarlo se despliega un menú | Muchas opciones, poco espacio |
| `.inline` | Todas las opciones en filas, con una marca ✓ en la elegida | Pocas opciones que quieres que se vean todas |
| `.wheel` | Una rueda que gira (solo iPhone y iPad) | Valores ordenados, como números |

`.inline` dentro de un `Form` es la forma de iOS de los **botones de opción** (los *radio buttons* de otros sistemas): cada opción en su fila y una marca en la elegida. `.labelsHidden()` esconde el título "Masa", que ya está en la sección.

> [!nota] Botones de opción en el Mac
>
> El Mac sí tiene botones de opción clásicos, con su círculo: `.pickerStyle(.radioGroup)`. Como `.checkbox`, solo existe en macOS.

## Contar: `Stepper`

```swift
Stepper("Pizzas: \(cantidad)", value: $cantidad, in: 1...10)
```

Dos botones, **−** y **+**, que restan y suman uno a un número, sin salir del rango. Al llegar a 10, el **+** se desactiva solo. Puedes cambiar el salto con `step: 5`. Es ideal para cantidades pequeñas, donde escribir el número con el teclado sería un fastidio.

## Acciones en un menú: `Menu`

```swift
Menu("Más opciones", systemImage: "ellipsis.circle") {
    Button("Lo de siempre", systemImage: "star") { … }
    Divider()
    Button("Empezar de nuevo", systemImage: "arrow.counterclockwise", role: .destructive) { … }
}
```

Un `Menu` es un botón que, al tocarlo, **despliega** otros botones. Sirve para tener muchas acciones a mano sin llenar la barra. En la barra de herramientas se muestra solo su icono.

- Dentro van `Button` normales, con texto e icono.
- **`Divider()`** dibuja una línea para separar grupos de acciones.
- **`role: .destructive`** marca una acción que borra o deshace algo: se pinta en rojo.
- Un `Menu` puede llevar dentro otro `Menu`: se abre como submenú.

> [!resumen] En resumen
>
> En iOS, para elegir varias opciones se usa un `Toggle` por opción; en el Mac se dibujan como casillas. `ForEach($coleccion) { $elemento in … }` da un *binding* a cada elemento. `Toggle(sources:isOn:)` resume varios interruptores y los cambia todos a la vez. El estilo de un `Picker` cambia cómo se elige: `.menu` despliega las opciones, `.inline` las muestra en filas (los botones de opción de iOS). `Stepper` suma y resta en un rango. `Menu` agrupa acciones detrás de un botón, con `Divider()` y `role: .destructive`.

> [!ejercicio] Practica
>
> 1. Añade un cuarto extra, "Jalapeño". ¿Cuántas líneas tienes que cambiar?
> 2. Cambia `.pickerStyle(.inline)` de la masa por `.segmented` y luego por `.menu`. ¿Cuál te gusta más para tres opciones?
> 3. Haz que el `Stepper` salte de 2 en 2, del 2 al 20, como si vendieras pizzas por parejas.
> 4. Añade al `Menu` un submenú "Tamaño" con un botón por tamaño.
> 5. Haz que **Lo de siempre** también encienda los champiñones. (Pista: busca su posición con `firstIndex(where:)`.)

> [!nota] Esta lección en Kotlin
>
> [Casillas, opciones y menús](/cursos/kotlin/interfaces-a-fondo/casillas-y-menus.html): la misma pizza con `Checkbox`, `TriStateCheckbox`, `RadioButton`, un menú desplegable de Material y `DropdownMenu`. Android sí tiene casillas y botones de opción, pero no tiene `Stepper`: allí lo harás con dos botones.
