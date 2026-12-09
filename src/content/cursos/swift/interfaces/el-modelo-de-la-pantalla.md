---
titulo: "El modelo de la pantalla: @Observable"
resumen: "Sacar los datos y las reglas de la vista a una clase `@Observable`: la vista la guarda con `@State`, SwiftUI se entera solo de qué propiedades cambian, las vistas hijas la reciben como un valor normal y `@Bindable` crea *bindings* a sus propiedades."
minutos: 18
orden: 11
---

Hasta ahora, cada pantalla guardaba sus datos en `@State` y los cambiaba en las acciones de sus botones. Para pantallas pequeñas está bien. Pero a medida que una app crece, las **reglas** (no admitir productos repetidos, calcular cuántos faltan, borrar los comprados) se mezclan con la descripción de la pantalla, y el `body` se vuelve difícil de leer y de probar.

Ya resolviste este problema una vez: en el [proyecto de tareas con tipos](/cursos/swift/objetos/proyecto-tareas-con-tipos.html) separaste el **modelo** de la **terminal**. Ahora harás lo mismo con las pantallas: los datos y sus reglas irán en una clase, el **modelo**, y la vista solo mostrará lo que el modelo tiene y le pedirá cosas.

## El modelo: una clase `@Observable`

```swift
@Observable
final class ListaDeLaCompra {
    private(set) var productos: [Producto] = []

    var pendientes: Int {
        productos.count(where: { !$0.comprado })
    }

    func agregar(_ nombre: String) {
        guard !nombre.isEmpty, !productos.contains(where: { $0.nombre == nombre }) else { return }
        productos.append(Producto(nombre: nombre))
    }
}
```

- Es una **clase**, no un `struct`: el modelo es **uno solo**, compartido por todas las vistas que lo usan (lección de [valor y referencia](/cursos/swift/objetos/valor-y-referencia.html)). Es `final` porque nadie va a heredar de ella.
- **`@Observable`** es una **macro**: escribe por ti el código que avisa a SwiftUI cada vez que cambia una propiedad. No tienes que marcar nada más: todas sus propiedades guardadas quedan vigiladas.
- `private(set)`: las vistas pueden leer los productos, pero solo el modelo puede cambiarlos, y siempre a través de sus métodos, que aplican las reglas. Como en `ListaDeTareas`.
- No hace falta `@MainActor`: en este proyecto todo el código ya está en el actor principal por defecto (la primera lección), y es justo lo que necesita un modelo que alimenta la pantalla.

## La app de la compra

```swift title="ListaDeLaCompra.swift"
import SwiftUI

struct Producto: Identifiable {
    let id = UUID()
    let nombre: String
    var comprado = false
}

@Observable
final class ListaDeLaCompra {
    private(set) var productos: [Producto] = []

    var pendientes: Int {
        productos.count(where: { !$0.comprado })
    }

    func agregar(_ nombre: String) {
        guard !nombre.isEmpty, !productos.contains(where: { $0.nombre == nombre }) else { return }
        productos.append(Producto(nombre: nombre))
    }

    func alternar(_ producto: Producto) {
        if let i = productos.firstIndex(where: { $0.id == producto.id }) {
            productos[i].comprado.toggle()
        }
    }

    func borrarComprados() {
        productos.removeAll(where: { $0.comprado })
    }
}

struct PantallaDeCompra: View {
    @State private var lista = ListaDeLaCompra()
    @State private var nuevo = ""

    var body: some View {
        NavigationStack {
            List {
                Section {
                    HStack {
                        TextField("Añadir producto", text: $nuevo)
                            .onSubmit(agregar)
                        Button("Añadir", action: agregar)
                            .disabled(nuevo.isEmpty)
                    }
                }
                Section("\(lista.pendientes) por comprar") {
                    ForEach(lista.productos) { producto in
                        FilaDeProducto(producto: producto) {
                            lista.alternar(producto)
                        }
                    }
                }
            }
            .navigationTitle("La compra")
            .toolbar {
                Button("Quitar comprados") {
                    lista.borrarComprados()
                }
                .disabled(lista.pendientes == lista.productos.count)
            }
        }
    }

    private func agregar() {
        lista.agregar(nuevo)
        nuevo = ""
    }
}

struct FilaDeProducto: View {
    let producto: Producto
    let alPulsar: () -> Void

    var body: some View {
        Button(action: alPulsar) {
            Label {
                Text(producto.nombre)
                    .strikethrough(producto.comprado)
                    .foregroundStyle(producto.comprado ? .secondary : .primary)
            } icon: {
                Image(systemName: producto.comprado ? "checkmark.circle.fill" : "circle")
            }
        }
    }
}

#Preview {
    PantallaDeCompra()
}
```

Añade unos productos en el lienzo, toca algunos para marcarlos y pulsa **Quitar comprados**.

## Cómo se conectan vista y modelo

**La vista crea el modelo y lo guarda con `@State`**: `@State private var lista = ListaDeLaCompra()`. Igual que con un número o un texto, `@State` hace que la vista sea la **dueña** del modelo y lo conserve mientras está en pantalla. Sin `@State`, cada vez que SwiftUI volviera a crear el `struct` de la vista, crearía una lista nueva y vacía.

**La vista lee y le pide cosas**: lee `lista.productos` y `lista.pendientes`, y llama a `lista.agregar(…)`, `lista.alternar(…)` y `lista.borrarComprados()`. No sabe cómo funcionan por dentro: si mañana cambias la regla de los repetidos, la vista ni se entera.

**SwiftUI sabe qué mirar.** Mientras calcula el `body`, SwiftUI apunta qué propiedades del modelo **lee**. Cuando una de ellas cambia, vuelve a calcular ese `body`, y solo ese. Si una vista no lee `productos`, un cambio en los productos no la toca. No tienes que decir qué vigilar: con leerlo basta.

**Las vistas hijas reciben lo que necesitan.** `FilaDeProducto` recibe un `Producto` (un valor) y una acción, como las piezas de la lección de vistas reutilizables. No necesita el modelo entero. Si alguna vez una vista hija necesita el modelo, se le pasa como una propiedad normal, `let lista: ListaDeLaCompra`, y también se actualiza cuando lee algo que cambia.

**El texto que se escribe se queda en la vista.** `nuevo` sigue siendo un `@State` de la pantalla: es un detalle de la interfaz (lo que hay escrito en el campo ahora), no un dato de la app. En el modelo va lo que importa aunque no hubiera pantalla: los productos y sus reglas.

Y dos detalles nuevos:

- **`.onSubmit(agregar)`** ejecuta una función cuando la persona pulsa <kbd>Intro</kbd> (o el botón de aceptar del teclado) en el campo. Le pasas la función por su nombre, sin paréntesis, igual que a `Button(…, action: agregar)`.
- **`Label { … } icon: { … }`** es la forma larga de `Label`, para cuando el texto o el icono necesitan modificadores. `.strikethrough(producto.comprado)` tacha el texto solo si está comprado.

## *Bindings* a un modelo: `@Bindable`

¿Y si un control necesita un *binding* a una propiedad del modelo? Por ejemplo, si el modelo tuviera `var ordenarPorNombre = false` y quisieras un `Toggle` para cambiarlo. Con el `@State` que guarda el modelo, basta con `$`:

```swift
Toggle("Ordenar por nombre", isOn: $lista.ordenarPorNombre)
```

Pero si el modelo te llega como una propiedad normal, en una vista hija, no tienes `$`. Para eso está **`@Bindable`**:

```swift
struct AjustesDeLista: View {
    @Bindable var lista: ListaDeLaCompra

    var body: some View {
        Toggle("Ordenar por nombre", isOn: $lista.ordenarPorNombre)
    }
}
```

`@Bindable` no guarda nada ni crea nada: solo te deja sacar *bindings* (`$lista.algo`) de un modelo `@Observable` que te prestan.

> [!consejo] ¿Cuándo crear un modelo?
>
> No todo necesita uno. Un contador o un formulario sencillo están bien con `@State`. Crea un modelo cuando la pantalla tenga **reglas** (validar, calcular, combinar datos), cuando varias vistas compartan los mismos datos o cuando los datos vengan de fuera (internet, un archivo). Ahí es donde un modelo brilla: en la próxima lección cargará datos sin congelar la pantalla.

> [!resumen] En resumen
>
> Un modelo es una clase `@Observable` con los datos de la pantalla y sus reglas, que protege sus datos con `private(set)` y ofrece métodos para cambiarlos. La vista que lo crea lo guarda con `@State`, lee sus propiedades y llama a sus métodos. SwiftUI apunta qué propiedades lee cada `body` y lo vuelve a calcular solo cuando una de ellas cambia. Las vistas hijas reciben el modelo como una propiedad normal, o mejor solo los datos que necesitan; con `@Bindable` pueden crear *bindings* a sus propiedades. Lo que es solo de la interfaz, como el texto de un campo, se queda en la vista.

> [!ejercicio] Practica
>
> 1. Añade al modelo una propiedad calculada `hayComprados: Bool` y úsala en el `.disabled` del botón de la barra, en lugar de comparar dos números.
> 2. Haz que `agregar` ignore las mayúsculas al buscar repetidos: "Leche" y "leche" son el mismo producto. ¿Has tenido que tocar la vista?
> 3. Añade `var ordenarPorNombre = false` al modelo y una propiedad calculada `productosVisibles` que los devuelva ordenados si toca. Añade un `Toggle` en una nueva `Section` y usa `productosVisibles` en el `ForEach`.
> 4. Añade al modelo un método `borrar(_ producto: Producto)` y úsalo con `.swipeActions` en cada fila.

> [!nota] Esta lección en Kotlin
>
> [El modelo de la pantalla: ViewModel](/cursos/kotlin/interfaces/el-modelo-de-la-pantalla.html): la misma app con un `ViewModel` que expone sus datos con `StateFlow`. Allí el modelo además sobrevive al girar el teléfono.
