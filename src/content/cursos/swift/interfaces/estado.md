---
titulo: "El estado: pantallas que cambian"
resumen: "Hacer pantallas que reaccionan con `@State`: por qué una propiedad normal no sirve, cómo SwiftUI vuelve a calcular `body` cuando el estado cambia, botones con sus estilos, vistas que aparecen con `if` y cambios animados con `withAnimation`."
minutos: 16
orden: 5
---

Hasta ahora tus pantallas eran fijas: mostraban siempre lo mismo. Una app de verdad **cambia**: un contador sube al pulsar un botón, un detalle se despliega, una casilla se marca. En esta lección aprenderás la pieza que lo hace posible: el **estado**.

## Un contador que no compila

Vamos a hacer un contador con un botón. La idea obvia es guardar la cuenta en una propiedad y sumarle uno al pulsar:

```swift title="Contador.swift" falla
import SwiftUI

struct Contador: View {
    var cuenta = 0

    var body: some View {
        VStack {
            Text("\(cuenta)")
            Button("Sumar") {
                cuenta += 1
            }
        }
    }
}
```

```salida
Contador.swift:10:24: error: left side of mutating operator isn't mutable: 'self' is immutable
```

En Xcode, el error aparece en rojo junto a la línea `cuenta += 1`.

- `Button("Sumar") { … }` crea un botón con un texto y una **acción**: el closure se ejecuta cada vez que alguien lo pulsa.
- La acción intenta cambiar `cuenta`, pero una vista es un `struct`, y un `struct` no puede cambiar sus propiedades desde dentro de un closure normal. Ya lo viste en la lección de [métodos](/cursos/swift/objetos/metodos.html): hacía falta `mutating`.

Y aunque se pudiera, no serviría. SwiftUI **crea y destruye** tus vistas constantemente: cada vez que algo cambia, vuelve a crear los `struct` y les pide su `body` otra vez. Un dato guardado en una propiedad normal se perdería en cada vuelta.

## `@State`: datos que la vista recuerda

La solución es marcar la propiedad con **`@State`**:

```swift title="Contador.swift"
import SwiftUI

struct Contador: View {
    @State private var cuenta = 0

    var body: some View {
        VStack(spacing: 16) {
            Text("\(cuenta)")
                .font(.system(size: 64, weight: .bold))
            HStack {
                Button("Restar") {
                    cuenta -= 1
                }
                .buttonStyle(.bordered)
                Button("Sumar") {
                    cuenta += 1
                }
                .buttonStyle(.borderedProminent)
            }
            if cuenta >= 10 {
                Text("¡Llegaste a diez! 🎉")
            }
            Button("Reiniciar", role: .destructive) {
                cuenta = 0
            }
            .disabled(cuenta == 0)
        }
    }
}

#Preview {
    Contador()
}
```

Pulsa los botones en el lienzo: el número cambia, y al llegar a 10 aparece el mensaje.

- `@State` le dice a SwiftUI: "guarda tú este dato, fuera del `struct`, y consérvalo mientras la vista esté en pantalla". Por eso sobrevive aunque el `struct` se cree de nuevo, y por eso se puede cambiar desde la acción de un botón.
- Es `private` porque el estado **pertenece a la vista**: nadie de fuera debería tocarlo. Es la recomendación de Apple para todo `@State`.
- `if cuenta >= 10 { … }` dentro de una pila: la vista solo existe cuando se cumple la condición. Puedes usar `if`, `if`-`else` y `switch` dentro de un `body`.
- `.disabled(cuenta == 0)` desactiva el botón cuando no hay nada que reiniciar. `role: .destructive` lo pinta en rojo, porque borra algo.

## Lo que pasa al pulsar

Esta es la idea más importante del módulo, así que despacio:

1. Pulsas **Sumar**. La acción cambia `cuenta` de 0 a 1.
2. SwiftUI se da cuenta de que un `@State` ha cambiado y vuelve a pedir el `body` de la vista.
3. El nuevo `body` dice `Text("1")`. SwiftUI lo compara con lo que había y actualiza **solo** el texto.

Fíjate en lo que **no** hiciste: nunca escribiste "cambia el texto". Solo cambiaste el dato, y la pantalla lo siguió. La pantalla es una **función del estado**:

```texto
pantalla = body(estado)
```

Por eso `body` debe ser rápido y no hacer nada más que describir: SwiftUI lo llama muchas veces.

## Estilos de botón

| Estilo | Aspecto | Para |
| --- | --- | --- |
| `.borderedProminent` | Relleno del color principal | La acción principal de la pantalla |
| `.bordered` | Fondo suave | Acciones secundarias |
| `.borderless` | Solo el texto en color | Acciones discretas (es el de por defecto en casi todas partes) |

Si el texto no basta, la etiqueta de un botón puede ser cualquier vista:

```swift
Button {
    cuenta += 1
} label: {
    Label("Sumar", systemImage: "plus.circle.fill")
}
```

Aquí hay dos closures: la acción, entre las primeras llaves, y la etiqueta, detrás de `label:`. Es la forma de escribir varios closures finales.

## Mostrar y ocultar, con animación

Un `@State` de tipo `Bool` sirve para mostrar u ocultar partes de la pantalla:

```swift title="DetalleDePedido.swift"
import SwiftUI

struct DetalleDePedido: View {
    @State private var mostrarDetalle = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Pedido #1024")
                .font(.headline)
            Button(mostrarDetalle ? "Ocultar detalle" : "Ver detalle") {
                withAnimation {
                    mostrarDetalle.toggle()
                }
            }
            if mostrarDetalle {
                Text("2 cafés de olla\n1 pan de muerto\nTotal: 95 pesos")
                    .foregroundStyle(.secondary)
            }
        }
        .padding()
    }
}

#Preview {
    DetalleDePedido()
}
```

- `mostrarDetalle.toggle()` cambia un `Bool` a su contrario.
- El texto del botón depende del estado: con el operador ternario, dice "Ocultar" o "Ver" según toque.
- `withAnimation { … }` hace que los cambios de pantalla que provoca ese cambio de estado se **animen**: el detalle aparece y desaparece con un fundido, en lugar de golpe. Solo envuelves el cambio del dato; SwiftUI anima lo demás.
- `\n` dentro de un texto es un salto de línea.

> [!nota] ¿Y si giro el teléfono?
>
> El estado de una vista se conserva mientras la vista sigue en pantalla, también al girar el aparato o al cambiar el tamaño de la ventana en el Mac. Se pierde cuando la vista desaparece (por ejemplo, al cerrar la pantalla) o al cerrar la app. Para guardar datos de forma permanente hará falta otra cosa, que verás en el módulo de datos.

> [!resumen] En resumen
>
> Un `@State private var` es un dato que la vista recuerda y que puede cambiar. Cuando cambia, SwiftUI vuelve a pedir el `body` y actualiza solo lo que cambió: la pantalla es una función del estado. `Button("Texto") { acción }` ejecuta su closure al pulsarlo; se le da estilo con `.buttonStyle`, se desactiva con `.disabled` y se marca como destructivo con `role:`. Dentro de un `body` puedes usar `if` para mostrar vistas según el estado, y `withAnimation` anima los cambios.

> [!ejercicio] Practica
>
> 1. Haz que el contador no baje de cero: desactiva "Restar" cuando la cuenta sea 0.
> 2. Añade un botón "+10" con un icono, usando la forma `Button { … } label: { … }`.
> 3. Haz que el número se pinte de rojo cuando sea negativo y de verde cuando sea positivo. Pista: `.foregroundStyle(cuenta < 0 ? .red : .green)`.
> 4. Crea una vista `Interruptor` con un `@State` de tipo `Bool` y un botón que muestre una bombilla encendida (`lightbulb.fill`) o apagada (`lightbulb`).

> [!nota] Esta lección en Kotlin
>
> [El estado: pantallas que cambian](/cursos/kotlin/interfaces/estado.html): lo mismo con `remember` y `mutableStateOf`. En Android, además, hace falta `rememberSaveable` para que el estado sobreviva al girar el teléfono.
