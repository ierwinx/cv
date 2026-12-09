---
titulo: "Listas"
resumen: "Mostrar colecciones de datos con `List` y `ForEach`: por qué los elementos deben ser `Identifiable`, filas que cambian al tocarlas, borrar deslizando con `.onDelete` y un mensaje para la lista vacía con `ContentUnavailableView`."
minutos: 17
orden: 7
---

Contactos, canciones, mensajes, tareas: casi todas las apps tienen una **lista**. En SwiftUI se hacen con `List`, que muestra filas que se desplazan con el dedo, y `ForEach`, que crea una fila por cada elemento de un array.

## Los datos: elementos con identidad

Antes de mostrar una lista, SwiftUI necesita saber **quién es quién**. Si borras el tercer contacto, tiene que saber qué fila quitar y animarla; si cambias uno, qué fila actualizar. Para eso, cada elemento debe tener un identificador único: debe adoptar **`Identifiable`**.

```swift
struct Contacto: Identifiable {
    let id = UUID()
    let nombre: String
    let telefono: String
    var favorito = false
}
```

- `Identifiable` pide una sola propiedad: `id`, que no se repita.
- `UUID()` crea un identificador **universal único**, un código como `E621E1F8-C36C-495A-93FC-0C247A3E6E5F`. Cada vez que llamas a `UUID()` sale uno distinto, así que cada contacto tiene el suyo, aunque dos se llamen igual.

> [!aviso] No uses la posición como identidad
>
> Podría parecer que la posición en el array sirve de identificador. Pero cuando borras el primer elemento, todos los demás cambian de posición, y SwiftUI creería que han cambiado todos. El `id` tiene que ir **con el dato**, no con su posición.

## La lista

```swift title="ListaDeContactos.swift"
import SwiftUI

struct Contacto: Identifiable {
    let id = UUID()
    let nombre: String
    let telefono: String
    var favorito = false
}

struct ListaDeContactos: View {
    @State private var contactos = [
        Contacto(nombre: "Ana López", telefono: "55 1234 5678"),
        Contacto(nombre: "Luis Pérez", telefono: "55 8765 4321"),
        Contacto(nombre: "Marta Ruiz", telefono: "33 2468 1357", favorito: true),
        Contacto(nombre: "Pedro Gómez", telefono: "81 1357 2468"),
    ]

    var body: some View {
        List {
            ForEach(contactos) { contacto in
                HStack {
                    VStack(alignment: .leading) {
                        Text(contacto.nombre)
                            .font(.headline)
                        Text(contacto.telefono)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                    Spacer()
                    Button {
                        alternarFavorito(contacto)
                    } label: {
                        Image(systemName: contacto.favorito ? "star.fill" : "star")
                            .foregroundStyle(.yellow)
                    }
                    .buttonStyle(.borderless)
                    .accessibilityLabel(contacto.favorito ? "Quitar de favoritos" : "Añadir a favoritos")
                }
            }
            .onDelete { posiciones in
                contactos.remove(atOffsets: posiciones)
            }
        }
        .overlay {
            if contactos.isEmpty {
                ContentUnavailableView("Sin contactos", systemImage: "person.crop.circle.badge.xmark")
            }
        }
    }

    private func alternarFavorito(_ contacto: Contacto) {
        if let i = contactos.firstIndex(where: { $0.id == contacto.id }) {
            contactos[i].favorito.toggle()
        }
    }
}

#Preview {
    ListaDeContactos()
}
```

En el lienzo verás cuatro filas con su estrella. Toca una estrella y desliza una fila hacia la izquierda.

## Pieza a pieza

**`List`** es el contenedor: dibuja filas separadas por líneas finas, con el aspecto de las listas del sistema (como las de Ajustes), y deja desplazarlas con el dedo. Además es **perezosa**: solo crea las filas que caben en pantalla, y va creando las demás según te desplazas. Una lista de 10 000 contactos va igual de fluida que una de 4.

**`ForEach(contactos) { contacto in … }`** recorre el array y crea una fila por elemento. Como `Contacto` es `Identifiable`, `ForEach` usa su `id` para seguir la pista a cada fila. El closure recibe el elemento y describe su fila: cualquier vista sirve.

**El estado es el array**. `contactos` es un `@State`, así que cuando lo cambias, la lista se actualiza sola: añade, quita o cambia solo las filas afectadas.

**La estrella** es un botón con un icono que depende del dato: `star.fill` si es favorito y `star` si no. `.buttonStyle(.borderless)` es importante dentro de una lista: sin él, al tocar **cualquier parte** de la fila se pulsaría el botón.

**`alternarFavorito`** busca la posición del contacto en el array con `firstIndex(where:)`, comparando por `id`, y cambia su `favorito`. Recuerda que `Contacto` es un `struct`: `contactos[i].favorito.toggle()` cambia el que está guardado en el array, no una copia (lección de [valor y referencia](/cursos/swift/objetos/valor-y-referencia.html)). Es `private` porque es un detalle interno de la vista.

**`.onDelete`** se pone sobre el `ForEach` y activa el gesto de **deslizar para borrar**. Recibe las posiciones de las filas que hay que quitar (un `IndexSet`, un conjunto de posiciones), y `remove(atOffsets:)` las quita del array. En el Mac, la fila se borra seleccionándola y pulsando la tecla de borrar.

**`ContentUnavailableView`** es la pantalla estándar de "aquí no hay nada", con un icono grande y un texto. `.overlay` la pone **encima** de la lista solo cuando el array está vacío. Borra los cuatro contactos para verla.

> [!consejo] Listas de cosas simples
>
> Si los elementos son textos o números sin repetir, no hace falta un tipo `Identifiable`: el propio valor sirve de identidad. Para eso está el parámetro `id: \.self`: `ForEach(["Rojo", "Verde", "Azul"], id: \.self) { color in Text(color) }`. Solo vale si **ningún valor se repite**.

## `List` sin `ForEach`

`List` también acepta vistas fijas, como una pila. Es útil para pantallas de ajustes, donde las filas no salen de un array:

```swift
List {
    Text("Cuenta")
    Text("Notificaciones")
    Text("Privacidad")
}
```

Y puedes mezclar: filas fijas y un `ForEach` dentro de la misma lista.

> [!resumen] En resumen
>
> `List` muestra filas desplazables y solo crea las que se ven. `ForEach(array) { elemento in … }` crea una fila por elemento; los elementos deben ser `Identifiable` (con un `id` único, como `UUID()`) o usar `id: \.self` si son valores simples que no se repiten. Si el array es un `@State`, la lista sigue sus cambios. `.onDelete` activa el deslizar para borrar, y `ContentUnavailableView` muestra un mensaje cuando la lista está vacía. Los botones dentro de una fila llevan `.buttonStyle(.borderless)`.

> [!ejercicio] Practica
>
> 1. Añade un quinto contacto al array inicial.
> 2. Muestra los favoritos primero. Pista: en lugar de `contactos`, recorre `contactos.sorted { $0.favorito && !$1.favorito }`. ¿Siguen funcionando la estrella y el borrado? (Pista: `onDelete` da posiciones del array que recorres, no de `contactos`.)
> 3. Añade un `Text` encima de la lista que diga cuántos favoritos hay. Pista: `contactos.count(where: { $0.favorito })`, y un `VStack` con el texto y la lista.
> 4. Crea una lista de ajustes con filas fijas que usen `Label` con un icono cada una.

> [!nota] Esta lección en Kotlin
>
> [Listas](/cursos/kotlin/interfaces/listas.html): la misma lista con `LazyColumn` e `items`, y el borrado con `SwipeToDismissBox`. Compose no trae una pantalla de "lista vacía": se hace a mano.
