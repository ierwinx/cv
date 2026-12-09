---
titulo: "Organizar la pantalla: pilas"
resumen: "Colocar vistas en vertical, en horizontal y unas encima de otras con `VStack`, `HStack` y `ZStack`; alinearlas y separarlas con `alignment` y `spacing`; empujarlas con `Spacer`, separarlas con `Divider` y desplazar lo que no cabe con `ScrollView`."
minutos: 15
orden: 4
---

Ya sabes crear piezas sueltas: textos, iconos, imágenes, etiquetas. Una pantalla de verdad las **coloca**: el título arriba, un icono a la izquierda del texto, un número encima de una campana. En SwiftUI todo eso se hace con tres pilas, combinadas unas dentro de otras.

| Pila | Coloca su contenido |
| --- | --- |
| `VStack` | De arriba abajo (vertical) |
| `HStack` | De izquierda a derecha (horizontal) |
| `ZStack` | Uno encima de otro, como capas |

## Alinear y separar

Una pila acepta dos parámetros: `alignment`, cómo se alinean las vistas entre sí, y `spacing`, cuánto espacio dejar entre una y otra.

```swift title="FilaDeTarea.swift"
import SwiftUI

struct FilaDeTarea: View {
    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "circle")
                .font(.title2)
                .foregroundStyle(.tint)
            VStack(alignment: .leading, spacing: 2) {
                Text("Comprar leche")
                Text("Hoy, 18:00")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            Text("🔴")
        }
        .padding()
    }
}

#Preview {
    FilaDeTarea()
}
```

- La fila es un `HStack` con tres cosas: un icono, un `VStack` con dos textos y un emoji. Las pilas se meten unas dentro de otras tanto como haga falta.
- `VStack(alignment: .leading)` alinea los dos textos por su **borde de inicio** (la izquierda, en español). Sin `alignment`, los centraría entre sí. En un `HStack`, `alignment` puede ser `.top`, `.center` (el de por defecto) o `.bottom`.
- `spacing: 12` deja 12 puntos entre cada elemento. Sin `spacing`, SwiftUI elige una separación razonable.
- `Spacer()` es un **espacio flexible**: ocupa todo el sitio libre. Aquí empuja el emoji hasta el borde derecho. Sin él, los tres elementos quedarían juntos en el centro.

> [!consejo] *Leading* y *trailing*, no izquierda y derecha
>
> SwiftUI dice `.leading` (inicio) y `.trailing` (final) en lugar de izquierda y derecha. En idiomas que se escriben de derecha a izquierda, como el árabe, SwiftUI da la vuelta a toda la pantalla sola, y tu "inicio" pasa a estar a la derecha.

## Capas con `ZStack`

`ZStack` pone sus vistas **una encima de otra**: la primera queda al fondo y la última, delante. Con `alignment` eliges en qué punto se apilan:

```swift title="CampanaConAviso.swift"
import SwiftUI

struct CampanaConAviso: View {
    var body: some View {
        ZStack(alignment: .topTrailing) {
            Image(systemName: "bell.fill")
                .font(.largeTitle)
                .foregroundStyle(.secondary)
            Text("3")
                .font(.caption)
                .bold()
                .foregroundStyle(.white)
                .padding(6)
                .background(.red, in: .circle)
        }
    }
}

#Preview {
    CampanaConAviso()
}
```

La campana va al fondo y el círculo rojo con el número, encima, en la esquina de arriba a la derecha (`.topTrailing`). Otros valores: `.center` (el de por defecto), `.top`, `.bottomLeading`…

> [!nota] `ZStack` o `.background`
>
> En la lección de modificadores pusiste fondos con `.background`. Es parecido a un `ZStack`, con una diferencia: con `.background`, **manda la vista principal** y el fondo se ajusta a su tamaño; en un `ZStack`, todas las capas cuentan igual y la pila mide lo que la más grande. Para fondos y adornos, `.background` y `.overlay`; para capas que importan por igual, `ZStack`.

## Una pantalla completa

Combinando las tres pilas se hace casi cualquier pantalla:

```swift title="PerfilDeUsuario.swift"
import SwiftUI

struct PerfilDeUsuario: View {
    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "person.crop.circle.fill")
                .font(.system(size: 80))
                .foregroundStyle(.tint)
            VStack {
                Text("Ana López")
                    .font(.title)
                    .bold()
                Text("Se unió en 2024")
                    .foregroundStyle(.secondary)
            }
            Divider()
            HStack {
                VStack {
                    Text("128").font(.title2).bold()
                    Text("Tareas").font(.caption)
                }
                Spacer()
                VStack {
                    Text("12").font(.title2).bold()
                    Text("Listas").font(.caption)
                }
                Spacer()
                VStack {
                    Text("5").font(.title2).bold()
                    Text("Días seguidos").font(.caption)
                }
            }
            Spacer()
        }
        .padding()
    }
}

#Preview {
    PerfilDeUsuario()
}
```

- `.font(.system(size: 80))` da un tamaño fijo al icono. Para iconos grandes y decorativos está bien; para texto, usa siempre los estilos.
- Cuando una vista tiene un solo modificador, puedes escribirlo en la misma línea: `Text("128").font(.title2).bold()`.
- `Divider()` dibuja una línea fina de separación. Dentro de un `VStack` es horizontal; dentro de un `HStack`, vertical.
- Los dos `Spacer()` del `HStack` reparten el espacio libre a partes iguales entre las tres cifras.
- El `Spacer()` del final empuja todo el contenido hacia arriba. Sin él, la pila quedaría centrada en vertical en la pantalla.

## Cuando no cabe: `ScrollView`

Una pila no se desplaza: si su contenido es más alto que la pantalla, lo que sobra queda fuera. Para que se pueda desplazar con el dedo, envuélvela en un `ScrollView`:

```swift
ScrollView {
    VStack {
        PerfilDeUsuario()
        TarjetaDeAviso()
        TarjetaDeAviso()
    }
}
```

Para listas largas de elementos parecidos hay una herramienta mejor, `List`, que verás en la lección de listas.

> [!resumen] En resumen
>
> `VStack` apila en vertical, `HStack` en horizontal y `ZStack` en capas. Las pilas se anidan unas dentro de otras. `alignment` alinea su contenido (`.leading`, `.top`, `.topTrailing`…) y `spacing` lo separa. `Spacer()` ocupa el espacio libre y empuja lo demás; `Divider()` dibuja una línea. Si el contenido no cabe, `ScrollView` lo hace desplazable.

> [!ejercicio] Practica
>
> 1. Cambia el emoji de `FilaDeTarea` por un `Text("Alta")` con el estilo de la `EtiquetaNuevo` de la lección anterior.
> 2. En `CampanaConAviso`, mueve el número a la esquina de abajo a la izquierda.
> 3. Quita el último `Spacer()` de `PerfilDeUsuario` y mira el lienzo. ¿Dónde queda el contenido?
> 4. Diseña la tarjeta de un contacto: foto redonda a la izquierda, nombre y teléfono a su derecha (uno debajo de otro) y un icono de teléfono (`phone.fill`) pegado al borde derecho.

> [!nota] Esta lección en Kotlin
>
> [Organizar la pantalla: filas y columnas](/cursos/kotlin/interfaces/organizar-la-pantalla.html): lo mismo con `Column`, `Row` y `Box`. En Compose, `Spacer` necesita `Modifier.weight(1f)` para ocupar el espacio libre.
