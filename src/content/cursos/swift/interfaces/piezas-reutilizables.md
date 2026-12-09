---
titulo: "Vistas reutilizables"
resumen: "Partir una pantalla en vistas pequeñas que reciben datos y acciones, dejar que una vista hija cambie el estado de su madre con `@Binding`, crear contenedores que reciben vistas con `@ViewBuilder` y previsualizarlo todo con `@Previewable`."
minutos: 17
orden: 8
---

Las pantallas crecen deprisa. La lista de contactos de la lección anterior ya tenía un `body` largo, con una fila entera escrita dentro del `ForEach`. Igual que partías un programa en funciones, una pantalla se parte en **vistas pequeñas**, cada una con su nombre, que se pueden reutilizar. En esta lección harás una pantalla para valorar un restaurante con tres piezas propias.

## Piezas con datos y acciones

La pieza más sencilla recibe datos, como el `Saludo` de la primera lección. Pero también puede recibir **qué hacer**: un closure, igual que un `Button`.

```swift title="BotonGrande.swift"
import SwiftUI

struct BotonGrande: View {
    let titulo: String
    let alPulsar: () -> Void

    var body: some View {
        Button(action: alPulsar) {
            Text(titulo)
                .bold()
                .frame(maxWidth: .infinity)
                .padding(.vertical, 8)
        }
        .buttonStyle(.borderedProminent)
    }
}

#Preview {
    BotonGrande(titulo: "Enviar") {
        print("Enviado")
    }
    .padding()
}
```

- `let alPulsar: () -> Void` es una propiedad de tipo función: "algo que no recibe nada y no devuelve nada", como en [closures](/cursos/swift/fundamentos/closures-y-lambdas.html).
- `Button(action: alPulsar)` le pasa esa función al botón como acción.
- Quien usa la pieza decide qué pasa al pulsarla, y como el closure es el último parámetro, lo escribe detrás: `BotonGrande(titulo: "Enviar") { … }`. Igual que con los botones de SwiftUI.

La pieza no sabe qué hace el botón, ni le importa. Solo sabe cómo se ve. Por eso sirve en cualquier pantalla.

## Cambiar el estado de otra vista: `@Binding`

Ahora, una pieza para valorar con estrellas. Al tocar la tercera estrella, la valoración pasa a ser 3. Pero ¿dónde vive esa valoración? Si la pieza tuviera su propio `@State`, la pantalla que la usa no se enteraría del valor elegido.

La regla es que cada dato viva en **un solo sitio**: la pantalla. La pieza recibe un **`@Binding`**, el mismo enlace de ida y vuelta que le pasabas a `TextField` y `Toggle`:

```swift title="Estrellas.swift"
import SwiftUI

struct Estrellas: View {
    @Binding var valor: Int
    var maximo = 5

    var body: some View {
        HStack {
            ForEach(1...maximo, id: \.self) { numero in
                Button {
                    valor = numero
                } label: {
                    Image(systemName: numero <= valor ? "star.fill" : "star")
                        .foregroundStyle(.yellow)
                }
                .buttonStyle(.borderless)
                .accessibilityLabel("\(numero) estrellas")
            }
        }
        .font(.title)
    }
}

#Preview {
    @Previewable @State var valor = 3
    Estrellas(valor: $valor)
}
```

- `@Binding var valor: Int` dice: "no guardo este dato; me lo prestan, y puedo leerlo y cambiarlo". Cuando la pieza hace `valor = numero`, en realidad cambia el `@State` de quien se lo prestó.
- `ForEach(1...maximo, id: \.self)` recorre los números del 1 al 5. Son valores simples que no se repiten, así que sirven de identidad.
- Cada estrella está llena si su número es menor o igual que la valoración.
- `var maximo = 5` es una propiedad con valor por defecto: puedes cambiarlo (`Estrellas(valor: $v, maximo: 10)`) o dejarlo.

Para previsualizarla hace falta un estado al que enlazarla. **`@Previewable`** permite declarar un `@State` dentro de un `#Preview`, solo para la vista previa. Toca las estrellas en el lienzo y cambian.

> [!consejo] `@State` o `@Binding`
>
> Pregúntate: **¿de quién es este dato?** Si es de esta vista y nadie más lo necesita, `@State private var`. Si es de otra vista que me lo presta para cambiarlo, `@Binding var`. Si solo lo muestro, sin cambiarlo, basta con `let`.

## Contenedores: piezas que reciben vistas

Algunas piezas no muestran datos, sino **otras vistas**: una tarjeta con un título y lo que quieras dentro. Como `VStack`, que recibe su contenido en un closure. Las tuyas también pueden:

```swift title="Seccion.swift"
import SwiftUI

struct Seccion<Contenido: View>: View {
    let titulo: String
    @ViewBuilder let contenido: Contenido

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(titulo)
                .font(.headline)
            contenido
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.quaternary, in: .rect(cornerRadius: 12))
    }
}

#Preview {
    Seccion(titulo: "Horario") {
        Text("Lunes a viernes, de 9:00 a 18:00")
        Text("Sábados, de 10:00 a 14:00")
    }
    .padding()
}
```

- `Seccion<Contenido: View>` es un tipo **genérico**, como los de la lección de [genéricos](/cursos/swift/objetos/genericos.html): `Contenido` es "algún tipo de vista", el que te pasen.
- `@ViewBuilder let contenido: Contenido` hace que el inicializador acepte un closure de **constructor de vistas**, el mismo que usan las pilas: varias vistas, una por línea, sin comas.
- En el `body`, `contenido` se coloca como una vista más, debajo del título.
- `.frame(maxWidth: .infinity, alignment: .leading)` estira la tarjeta a todo el ancho, con su contenido pegado al inicio. `.quaternary` es un gris muy suave del sistema, que se adapta al modo oscuro.

## La pantalla completa

Con las tres piezas, la pantalla se lee casi como un índice:

```swift title="ResenaDeRestaurante.swift"
import SwiftUI

struct ResenaDeRestaurante: View {
    @State private var valoracion = 3
    @State private var recomendar = true
    @State private var enviada = false

    var body: some View {
        VStack(spacing: 16) {
            Seccion(titulo: "Tu valoración") {
                Estrellas(valor: $valoracion)
                Text(textoDeValoracion)
                    .foregroundStyle(.secondary)
            }
            Seccion(titulo: "¿Lo recomiendas?") {
                Toggle("Recomendar a mis amigos", isOn: $recomendar)
            }
            BotonGrande(titulo: enviada ? "¡Gracias!" : "Enviar reseña") {
                enviada = true
            }
            .disabled(valoracion == 0 || enviada)
        }
        .padding()
    }

    private var textoDeValoracion: String {
        switch valoracion {
        case 0: "Sin valorar"
        case 1, 2: "Mejorable"
        case 3, 4: "Bueno"
        default: "¡Excelente!"
        }
    }
}

#Preview {
    ResenaDeRestaurante()
}
```

- La pantalla es la **dueña** de los datos: los tres `@State` viven aquí.
- A `Estrellas` le presta la valoración con `$valoracion`. Cuando tocas una estrella, cambia el `@State` de la pantalla, y por eso el texto de debajo se actualiza: hay una sola valoración, compartida.
- `textoDeValoracion` es una propiedad calculada privada que convierte el número en palabras con un `switch`. Sacar estos cálculos del `body` lo mantiene corto y legible.
- `.disabled` funciona también sobre tus piezas: desactiva todos los botones que haya dentro.

> [!resumen] En resumen
>
> Parte las pantallas en vistas pequeñas. Una vista recibe datos con `let`, acciones con propiedades de tipo función (`let alPulsar: () -> Void`) y otras vistas con `@ViewBuilder` y un tipo genérico. Cada dato vive en un solo sitio: la vista dueña lo guarda en `@State`, y si otra vista necesita cambiarlo, se lo presta con `$` y la otra lo recibe como `@Binding`. Para previsualizar una vista con `@Binding`, declara el estado con `@Previewable @State` dentro del `#Preview`.

> [!ejercicio] Practica
>
> 1. Usa `Estrellas` con `maximo: 10` en la pantalla. ¿Hay que cambiar algo más?
> 2. Añade a `Estrellas` una propiedad `var color: Color = .yellow` y úsala para pintar las estrellas.
> 3. Haz que tocar la estrella que ya está marcada como valoración la desmarque (la valoración baja a 0).
> 4. Convierte la fila de la lista de contactos de la lección anterior en una vista `FilaDeContacto` que reciba el contacto y una acción `alPulsarEstrella`.

> [!nota] Esta lección en Kotlin
>
> [Composables reutilizables](/cursos/kotlin/interfaces/piezas-reutilizables.html): las mismas piezas en Compose. En lugar de `@Binding`, la pieza recibe el valor y una lambda para avisar del nuevo: es la **elevación del estado**.
