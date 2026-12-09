---
titulo: "Hojas y alertas"
resumen: "Abrir una pantalla por encima de la actual con `.sheet`, cerrarla desde dentro con `@Environment(\\.dismiss)`, devolver datos con un closure, pedir confirmación con `.alert` y organizar campos con `Form`."
minutos: 16
orden: 10
---

No todo se abre con navegación en pila. Para **escribir algo nuevo** (un correo, un evento, una nota) las apps abren una **hoja** (*sheet*): una pantalla que sube desde abajo, tapa parte de la anterior y se cierra al terminar. Y para **confirmar algo serio**, como borrar, muestran una **alerta**: un cuadro pequeño con una pregunta y unos botones.

En esta lección harás una app de notas rápidas: una lista, una hoja para escribir notas nuevas y una alerta antes de borrarlas todas.

## La app de notas

```swift title="NotasRapidas.swift"
import SwiftUI

struct Nota: Identifiable {
    let id = UUID()
    let texto: String
}

struct NotasRapidas: View {
    @State private var notas = [Nota(texto: "Llamar al dentista"), Nota(texto: "Comprar pilas")]
    @State private var mostrarNuevaNota = false
    @State private var confirmarBorrado = false

    var body: some View {
        NavigationStack {
            List(notas) { nota in
                Text(nota.texto)
            }
            .navigationTitle("Notas")
            .toolbar {
                Button("Borrar todo", systemImage: "trash") {
                    confirmarBorrado = true
                }
                .disabled(notas.isEmpty)
                Button("Nueva nota", systemImage: "plus") {
                    mostrarNuevaNota = true
                }
            }
            .sheet(isPresented: $mostrarNuevaNota) {
                NuevaNota { texto in
                    notas.append(Nota(texto: texto))
                }
            }
            .alert("¿Borrar todas las notas?", isPresented: $confirmarBorrado) {
                Button("Borrar", role: .destructive) {
                    notas.removeAll()
                }
                Button("Cancelar", role: .cancel) {}
            } message: {
                Text("No se puede deshacer.")
            }
        }
    }
}

struct NuevaNota: View {
    let alGuardar: (String) -> Void

    @Environment(\.dismiss) private var cerrar
    @State private var texto = ""

    var body: some View {
        NavigationStack {
            Form {
                TextField("Escribe tu nota", text: $texto, axis: .vertical)
            }
            .navigationTitle("Nueva nota")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancelar") {
                        cerrar()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Guardar") {
                        alGuardar(texto)
                        cerrar()
                    }
                    .disabled(texto.isEmpty)
                }
            }
        }
        .presentationDetents([.medium, .large])
    }
}

#Preview {
    NotasRapidas()
}
```

En el lienzo, pulsa **+**: sube una hoja hasta media pantalla. Escribe una nota y pulsa **Guardar**. Luego pulsa la papelera.

## La hoja: `.sheet`

```swift
@State private var mostrarNuevaNota = false

.sheet(isPresented: $mostrarNuevaNota) {
    NuevaNota { … }
}
```

Una hoja se controla con un **`Bool`**, como el detalle que mostrabas y ocultabas en la lección de estado:

- Cuando `mostrarNuevaNota` pasa a `true`, SwiftUI sube la hoja con el contenido del closure.
- Cuando la hoja se cierra (con un botón o arrastrándola hacia abajo), SwiftUI vuelve a ponerlo a `false` por ti. Para eso le pasas un *binding*, con `$`.

Fíjate en que nunca escribes "abre la hoja": cambias un dato, y la pantalla lo sigue. Es la misma idea de siempre.

**`.presentationDetents([.medium, .large])`** elige las alturas que puede tener la hoja: empieza a media pantalla (`.medium`) y se puede arrastrar hasta arriba (`.large`). Sin él, ocupa toda la altura. Va **dentro** de la hoja, en su contenido.

## Cerrar desde dentro: `@Environment(\.dismiss)`

La hoja tiene sus propios botones de **Cancelar** y **Guardar**, que deben cerrarla. Pero el `Bool` vive en la pantalla de las notas, no en la hoja. Para eso está el **entorno** (*environment*): un conjunto de valores que SwiftUI pasa a todas las vistas, sin que tengas que dárselos tú.

```swift
@Environment(\.dismiss) private var cerrar
```

- `@Environment(\.dismiss)` lee del entorno la acción de **cerrar** la pantalla en la que está la vista. La guardamos con el nombre `cerrar`.
- Se usa como una función: `cerrar()`. Si la vista está en una hoja, la cierra; si la abriste con navegación en pila, vuelve atrás.

El entorno guarda muchas otras cosas: si el modo oscuro está activo (`\.colorScheme`), el idioma (`\.locale`), el tamaño de letra elegido (`\.dynamicTypeSize`)…

## Devolver datos: un closure

¿Cómo llega la nota escrita a la lista? La hoja recibe un closure, **`alGuardar`**, y lo llama con el texto antes de cerrarse. Quien abre la hoja decide qué hacer con él: aquí, añadirlo al array. Es la misma idea que el `BotonGrande` de la lección de vistas reutilizables, pero con un dato: el closure es de tipo `(String) -> Void`.

Así, `NuevaNota` no sabe nada de la lista de notas. Podrías usarla en otra app sin cambiarle nada.

## La barra de una hoja

```swift
ToolbarItem(placement: .cancellationAction) { … }
ToolbarItem(placement: .confirmationAction) { … }
```

Una hoja lleva su propio `NavigationStack`, para tener barra con título y botones. Con `ToolbarItem(placement:)` dices **qué papel** tiene cada botón, y SwiftUI lo coloca donde toca en cada sistema: en el iPhone, **Cancelar** a la izquierda y **Guardar** a la derecha, en negrita; en el Mac, abajo a la derecha, como en los diálogos de macOS.

## Formularios: `Form`

`Form` es un contenedor para **campos y controles**: los agrupa en secciones con fondo, con el aspecto de los formularios del sistema (como los de la app Ajustes). Funciona como una `List`, y acepta `Section` para agruparlos.

`TextField("…", text: $texto, axis: .vertical)` hace que el campo **crezca** hacia abajo si el texto no cabe en una línea, en lugar de desplazarse hacia el lado. Perfecto para notas.

## La alerta: `.alert`

```swift
.alert("¿Borrar todas las notas?", isPresented: $confirmarBorrado) {
    Button("Borrar", role: .destructive) { notas.removeAll() }
    Button("Cancelar", role: .cancel) {}
} message: {
    Text("No se puede deshacer.")
}
```

Se controla igual que la hoja, con un `Bool` y su *binding*. Recibe:

- Un **título**, la pregunta.
- Los **botones**, en un closure. Cualquier botón cierra la alerta al pulsarlo. `role: .destructive` lo pinta en rojo; `role: .cancel` lo marca como la salida segura, y es el que se activa si la persona cierra la alerta de otra forma.
- Un **mensaje** opcional, en un segundo closure detrás de `message:`.

> [!consejo] ¿Hoja o alerta?
>
> Usa una **alerta** para una pregunta corta con dos o tres respuestas, sobre todo antes de algo que no se puede deshacer. Usa una **hoja** cuando hay que escribir o elegir varias cosas. Y no abuses de las alertas: si cada acción pide confirmación, la gente acaba pulsando "Aceptar" sin leer.

> [!resumen] En resumen
>
> `.sheet(isPresented: $bool) { … }` abre una hoja cuando el `Bool` es `true`, y `.presentationDetents` elige sus alturas. Desde dentro se cierra con la acción `@Environment(\.dismiss)`, y los datos vuelven a quien la abrió con un closure. Una hoja lleva su propio `NavigationStack`, con botones colocados por su papel (`.cancellationAction`, `.confirmationAction`). `Form` agrupa campos y controles. `.alert("pregunta", isPresented: $bool) { botones } message: { … }` pide confirmación, con botones `role: .destructive` y `role: .cancel`.

> [!ejercicio] Practica
>
> 1. Añade a `NuevaNota` un `Toggle` "Importante", y haz que las notas importantes se muestren con una ⭐ delante. Pista: `Nota` necesitará una propiedad más, y `alGuardar`, otro parámetro.
> 2. Quita `.presentationDetents` y compara cómo se abre la hoja.
> 3. Haz que al tocar una nota de la lista se abra una alerta que muestre su texto completo con un solo botón, "Cerrar". Pista: existe `.alert(_:isPresented:presenting:actions:message:)`, o puedes guardar la nota tocada en un `@State` opcional.
> 4. Añade un botón "Borrar" en cada fila con `.swipeActions { Button("Borrar", role: .destructive) { … } }`. Es otra forma de borrar deslizando, que permite poner varios botones.

> [!nota] Esta lección en Kotlin
>
> [Hojas y diálogos](/cursos/kotlin/interfaces/hojas-y-alertas.html): la misma app con `ModalBottomSheet` y `AlertDialog`. En Android, el botón para crear algo nuevo suele ser un botón flotante (`FloatingActionButton`) en la esquina, y no hay un `Form`: se usa una columna normal.
