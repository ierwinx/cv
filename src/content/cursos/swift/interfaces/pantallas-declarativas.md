---
titulo: "Pantallas que se describen"
resumen: "Qué es una interfaz declarativa, cómo está hecha una app de SwiftUI (`App`, `WindowGroup`, `View` y `body`), cómo crear tu primera vista con parámetros y verla en el lienzo con `#Preview`."
minutos: 15
orden: 1
---

Hay dos formas de construir una pantalla. La antigua, llamada **imperativa**, se parece a dar órdenes: "crea una etiqueta, ponle este texto, colócala aquí; cuando pulsen el botón, busca la etiqueta y cámbiale el texto". Funciona, pero cada cambio es una orden más, y es fácil que la pantalla acabe mostrando algo que no cuadra con los datos.

SwiftUI usa la forma **declarativa**: tú **describes** cómo debe verse la pantalla para los datos que tienes ahora, y SwiftUI la dibuja. Cuando los datos cambian, no das órdenes: SwiftUI vuelve a leer tu descripción y actualiza solo lo que cambió.

| Imperativa | Declarativa (SwiftUI) |
| --- | --- |
| "Cambia el texto de la etiqueta a 3" | "La etiqueta muestra el número de tareas" |
| Tú mantienes la pantalla al día | La pantalla siempre refleja los datos |
| Un olvido deja la pantalla desactualizada | No hay nada que olvidar |

## El proyecto del módulo

Crea un proyecto nuevo igual que en [Tu primera app](/cursos/swift/primeros-pasos/tu-primera-app.html): **File → New → Project… → Multiplatform → App**, con el nombre `Interfaces`, guardado en `curso-swift/modulo-4`. Después, como siempre:

1. **Minimum Deployments**: iOS 18.0 y macOS 15.0.
2. **Supported Destinations**: iPhone, iPad y Mac.
3. **Build Settings → Swift Language Version**: Swift 6.

> [!nota] Todo en el actor principal
>
> En **Build Settings** verás también **Default Actor Isolation** con el valor `MainActor`. Xcode lo pone así en los proyectos de app nuevos: todo tu código corre en el actor principal salvo que digas lo contrario. Es justo lo que viste en la lección del [hilo principal](/cursos/swift/concurrencia/el-hilo-principal.html): la pantalla solo se toca desde ahí. Déjalo como está.

## Cómo está hecha una app

La plantilla crea dos archivos. El primero, `InterfacesApp.swift`, es el **punto de partida** de la app:

```swift title="InterfacesApp.swift"
import SwiftUI

@main
struct InterfacesApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
        }
    }
}
```

- `@main` marca dónde empieza el programa. En los scripts empezaba en la primera línea; en una app empieza aquí.
- `InterfacesApp` es un `struct` que adopta el protocolo `App`. Su `body` describe las **escenas** de la app.
- `WindowGroup` es una ventana: en el iPhone ocupa toda la pantalla; en el Mac es una ventana normal, y puedes abrir varias. Dentro va la primera vista que se muestra: `ContentView`.

Este archivo casi nunca lo tocarás. El segundo, `ContentView.swift`, ya lo conoces: es la pantalla.

## Qué es una vista

En SwiftUI, cada cosa que se ve es una **vista** (*view*): un texto, una imagen, un botón y también una pantalla entera. Tus vistas son `struct` que adoptan el protocolo `View`, y ese protocolo pide una sola cosa: una propiedad calculada `body` que diga qué hay dentro.

```swift
struct ContentView: View {
    var body: some View {
        Text("Hola")
    }
}
```

- `struct ContentView: View`: un tipo tuyo que adopta un protocolo, como en la lección de [protocolos](/cursos/swift/objetos/protocolos-e-interfaces.html).
- `var body: some View`: una propiedad calculada que devuelve "alguna vista". Es el `some` que viste en [genéricos](/cursos/swift/objetos/genericos.html): no hace falta escribir el tipo exacto de lo que devuelves (que puede ser larguísimo), solo que es una vista.
- Dentro, sin `return`: como el cuerpo tiene una sola expresión, Swift la devuelve sola.

Las vistas se construyen **unas con otras**: tu pantalla contiene una pila, que contiene un texto y una imagen. Es como un juego de construcción en el que cada pieza puede contener otras.

## Tu primera vista

Crea un archivo nuevo: **File → New → File from Template…** (<kbd>⌘</kbd> + <kbd>N</kbd>), elige **SwiftUI View** y llámalo `Bienvenida`. Xcode lo crea con un `Text("Hello, World!")`. Cámbialo por esto:

```swift title="Bienvenida.swift"
import SwiftUI

struct Bienvenida: View {
    var body: some View {
        VStack {
            Text("📝")
            Text("Mis tareas")
            Text("Organiza tu día")
        }
    }
}

#Preview {
    Bienvenida()
}
```

Abre el lienzo si no lo ves (<kbd>⌥</kbd> + <kbd>⌘</kbd> + <kbd>Intro</kbd>) y verás los tres textos, uno debajo de otro, en el centro.

- `VStack` (*vertical stack*, pila vertical) coloca su contenido de arriba abajo. Lo que va entre sus llaves es un **closure**, escrito detrás de los paréntesis como aprendiste en [closures](/cursos/swift/fundamentos/closures-y-lambdas.html).
- Dentro del closure no hay comas ni `return`: cada línea es una vista y SwiftUI las junta todas. Esta forma especial de closure se llama ***view builder*** (constructor de vistas).
- `#Preview { … }` no forma parte de la app: le dice a Xcode qué mostrar en el lienzo. Puedes tener varios en el mismo archivo.

> [!consejo] El lienzo también se toca
>
> El lienzo no es una foto: es la vista funcionando. Cuando tengas botones o campos de texto podrás pulsarlos y escribir en ellos ahí mismo, sin ejecutar la app.

## Vistas con datos

Una vista es un `struct`, así que puede tener propiedades. Y como todo `struct`, recibe un inicializador automático con ellas:

```swift title="Saludo.swift"
import SwiftUI

struct Saludo: View {
    let nombre: String

    var body: some View {
        Text("¡Hola, \(nombre)!")
    }
}

#Preview {
    Saludo(nombre: "Ana")
}

#Preview("Nombre largo") {
    Saludo(nombre: "María de los Ángeles")
}
```

- `let nombre: String` es un dato que la vista recibe de fuera. Para crearla hay que dárselo: `Saludo(nombre: "Ana")`.
- `body` lo usa como cualquier método usaría una propiedad: `\(nombre)` dentro del texto.
- Los dos `#Preview` aparecen como dos pestañas en la parte de arriba del lienzo. El texto entre paréntesis es el nombre de la pestaña. Así compruebas de un vistazo cómo queda la vista con datos distintos.

Esta es la idea central de SwiftUI: **una vista es una función de sus datos**. Con "Ana" muestra un saludo; con otro nombre, otro. Nunca le dices "cambia el texto": le das otros datos.

## Mostrarla en la app

El lienzo es para diseñar, pero la app sigue mostrando `ContentView`. Abre `ContentView.swift` y cambia su `body` para que use tus vistas:

```swift title="ContentView.swift"
import SwiftUI

struct ContentView: View {
    var body: some View {
        VStack {
            Bienvenida()
            Saludo(nombre: "Ana")
        }
    }
}

#Preview {
    ContentView()
}
```

Ejecuta con <kbd>⌘</kbd> + <kbd>R</kbd> en un simulador de iPhone y luego en **My Mac**. Tus vistas se usan igual que las de SwiftUI: `Bienvenida()` es una pieza más, como `Text`.

En las próximas lecciones crearás un archivo por ejemplo y lo verás en el lienzo. Cuando quieras verlo en el simulador, ponlo en `ContentView`.

> [!error] Dos vistas con el mismo nombre
>
> Todos los archivos de un proyecto comparten los nombres. Si creas otro `struct Saludo` en otro archivo, Xcode dirá `Invalid redeclaration of 'Saludo'`. En este módulo cada ejemplo usa un nombre distinto; si haces pruebas, ponles nombres propios.

> [!resumen] En resumen
>
> En una interfaz declarativa describes cómo se ve la pantalla para los datos actuales, y SwiftUI la dibuja y la actualiza. Una app empieza en un `struct` con `@main` que adopta `App`; su `WindowGroup` muestra la primera vista. Cada vista es un `struct` que adopta `View` y describe su contenido en `var body: some View`. Las vistas se combinan unas con otras (`VStack` las apila), reciben datos como propiedades y se ven en el lienzo gracias a `#Preview`.

> [!ejercicio] Practica
>
> 1. Añade un cuarto texto a `Bienvenida` con la fecha de hoy escrita a mano.
> 2. Crea una vista `Tarjeta` con dos propiedades, `titulo` y `detalle`, que los muestre en un `VStack`. Añade dos `#Preview` con datos distintos.
> 3. Usa tres `Tarjeta` distintas en `ContentView` y ejecuta la app en el iPhone y en el Mac.
> 4. Quita `let` de la propiedad de `Saludo` y escribe `var nombre = "Mundo"`. ¿Cómo cambia la forma de crear la vista? (Pista: inicializador automático con valores por defecto, como en la lección de [tu primer tipo](/cursos/swift/objetos/tu-primer-tipo.html).)

> [!nota] Esta lección en Kotlin
>
> [Pantallas que se describen](/cursos/kotlin/interfaces/pantallas-declarativas.html): la misma idea con Jetpack Compose, donde cada vista es una función `@Composable`.
