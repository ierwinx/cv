---
titulo: "Campos de texto y controles"
resumen: "Recoger lo que escribe y elige la persona: `TextField` para escribir, `Picker` para elegir una opción, `Toggle` para sí o no y `Slider` para un número. Todos se conectan al estado con un *binding* (`$nombre`)."
minutos: 16
orden: 6
---

Con botones y `@State` la pantalla ya reacciona. Pero una app también necesita **preguntar**: tu nombre, qué tamaño quieres, si lo quieres con leche. Para eso están los **controles**. En esta lección harás un formulario para pedir un café con los cuatro más usados.

## El formulario completo

```swift title="PedidoDeCafe.swift"
import SwiftUI

enum TamanoDeCafe: String, CaseIterable, Identifiable {
    case chico = "Chico"
    case mediano = "Mediano"
    case grande = "Grande"

    var id: Self { self }
}

struct PedidoDeCafe: View {
    @State private var nombre = ""
    @State private var tamano = TamanoDeCafe.mediano
    @State private var conLeche = true
    @State private var azucar = 1.0
    @State private var confirmacion = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 20) {
            TextField("Tu nombre", text: $nombre)
                .textFieldStyle(.roundedBorder)

            Picker("Tamaño", selection: $tamano) {
                ForEach(TamanoDeCafe.allCases) { opcion in
                    Text(opcion.rawValue).tag(opcion)
                }
            }
            .pickerStyle(.segmented)

            Toggle("Con leche", isOn: $conLeche)

            VStack(alignment: .leading) {
                Text("Cucharadas de azúcar: \(Int(azucar))")
                Slider(value: $azucar, in: 0...3, step: 1)
            }

            Button("Pedir") {
                confirmacion = "☕ \(tamano.rawValue), \(conLeche ? "con" : "sin") leche, para \(nombre)"
            }
            .buttonStyle(.borderedProminent)
            .disabled(nombre.isEmpty)

            Text(confirmacion)
        }
        .padding()
    }
}

#Preview {
    PedidoDeCafe()
}
```

Pruébalo en el lienzo: escribe tu nombre, cambia el tamaño, apaga la leche, mueve el azúcar y pulsa **Pedir**. Ahora, pieza a pieza.

## El *binding*: `$nombre`

Cada control tiene su `@State`, y se lo pasas con un **`$` delante**: `$nombre`, `$tamano`, `$conLeche`. Ese `$` es la clave de la lección.

- `nombre` es el **valor**: el texto que hay ahora.
- `$nombre` es un ***binding*** (un enlace): una conexión de ida y vuelta con el estado. El control lo usa para **leer** el valor y para **escribir** uno nuevo.

Cuando escribes una letra en el campo, el `TextField` usa el *binding* para cambiar `nombre`. Como `nombre` es un `@State`, SwiftUI vuelve a pedir el `body`, y todo lo que depende del nombre se actualiza: el botón se activa en cuanto hay una letra. El dato vive en un solo sitio, el `@State`, y el control solo tiene un enlace a él.

> [!consejo] Con `$` o sin `$`
>
> Una regla sencilla: si el control **cambia** el dato, lleva `$` (`TextField`, `Toggle`, `Picker`, `Slider`). Si solo lo **muestra**, sin `$` (`Text("\(nombre)")`). Si olvidas el `$`, Xcode te avisa: `Cannot convert value of type 'String' to expected argument type 'Binding<String>'`.

## Escribir: `TextField`

```swift
TextField("Tu nombre", text: $nombre)
    .textFieldStyle(.roundedBorder)
```

- El primer texto es el ***placeholder***: aparece en gris mientras el campo está vacío, como pista de qué escribir.
- `.textFieldStyle(.roundedBorder)` le pone un borde redondeado. Sin él, en el iPhone es un campo sin borde, que encaja bien dentro de formularios y listas.

## Elegir una opción: `Picker`

```swift
Picker("Tamaño", selection: $tamano) {
    ForEach(TamanoDeCafe.allCases) { opcion in
        Text(opcion.rawValue).tag(opcion)
    }
}
.pickerStyle(.segmented)
```

- Las opciones salen de un `enum`. Gracias a `CaseIterable` (lección de [enumeraciones](/cursos/swift/objetos/enumeraciones.html)), `allCases` las da todas.
- `ForEach` crea una vista por cada elemento de una colección. Lo verás a fondo en la lección de listas. Para saber qué elemento es cada uno, necesita que el tipo adopte **`Identifiable`**: que tenga una propiedad `id` única. En un `enum`, cada caso es único, así que el `id` es el propio caso: `var id: Self { self }`.
- `.tag(opcion)` dice qué valor representa cada opción. Al tocarla, el `Picker` guarda ese valor en `tamano`.
- `.pickerStyle(.segmented)` lo muestra como botones pegados, ideal para pocas opciones. Sin estilo, SwiftUI elige uno según dónde esté: un menú desplegable, por ejemplo.

## Sí o no: `Toggle`

```swift
Toggle("Con leche", isOn: $conLeche)
```

Un interruptor enlazado a un `Bool`. El texto queda a la izquierda y el interruptor, pegado a la derecha. En el Mac se dibuja como una casilla de verificación: SwiftUI adapta cada control al aspecto de cada sistema.

## Un número: `Slider`

```swift
Slider(value: $azucar, in: 0...3, step: 1)
```

- Un deslizador enlazado a un número **decimal** (`Double`), por eso `azucar` empieza en `1.0`.
- `in: 0...3` es el rango, con el rango cerrado que conoces de los bucles. `step: 1` hace que salte de uno en uno: 0, 1, 2 o 3.
- Para mostrarlo sin decimales, `Int(azucar)` lo convierte a entero.

> [!nota] ¿Y para elegir una fecha?
>
> SwiftUI tiene más controles que funcionan igual, con un *binding*: `DatePicker` para fechas y horas, `Stepper` para sumar y restar de uno en uno, `ColorPicker` para colores. Si sabes usar uno, sabes usarlos todos.

> [!resumen] En resumen
>
> Los controles se conectan al estado con un *binding*: `$` delante de un `@State`. El control lee el valor y escribe el nuevo, y SwiftUI actualiza todo lo que depende de él. `TextField("pista", text: $texto)` para escribir; `Picker` con `.tag` para elegir una opción (`.pickerStyle(.segmented)` para pocas); `Toggle("…", isOn: $bool)` para sí o no; `Slider(value: $numero, in: rango, step: paso)` para un número. Para recorrer las opciones, `ForEach` necesita elementos `Identifiable`.

> [!ejercicio] Practica
>
> 1. Añade un `Toggle` "Para llevar" y que aparezca en la confirmación.
> 2. Añade un cuarto tamaño, "Extragrande", al `enum`. ¿Tienes que tocar algo del `Picker`?
> 3. Quita `.pickerStyle(.segmented)` y mira cómo lo dibuja SwiftUI en el iPhone y en el Mac.
> 4. Después de pedir, deja el campo del nombre vacío (`nombre = ""`). ¿Qué pasa con el botón?
> 5. Añade un `Stepper("Cafés: \(cantidad)", value: $cantidad, in: 1...10)` con su `@State` y úsalo en la confirmación.

> [!nota] Esta lección en Kotlin
>
> [Campos de texto y controles](/cursos/kotlin/interfaces/campos-y-controles.html): el mismo formulario con `OutlinedTextField`, botones segmentados, `Switch` y `Slider`. En Compose, los controles no reciben un enlace: te dan el valor nuevo y tú actualizas el estado.
