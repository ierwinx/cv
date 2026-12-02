---
titulo: "Tu primera app"
resumen: "Creas una app con SwiftUI para iPhone, iPad y Mac, fijas iOS 18 y macOS 15 como versiones mínimas, la abres en el simulador y en tu Mac y cambias lo que muestra."
minutos: 15
orden: 8
---

Antes de meternos en los fundamentos, vas a ver hacia dónde vamos: una app de verdad, abierta en un iPhone y en tu Mac. **No hace falta que entiendas el código todavía.** Solo vas a crear el proyecto, ejecutarlo y cambiar un texto. Todo lo demás lo aprenderás con calma en los próximos módulos.

## Crear el proyecto

1. En Xcode, **File → New → Project…** (<kbd>⇧</kbd> + <kbd>⌘</kbd> + <kbd>N</kbd>).
2. Arriba, elige la pestaña **Multiplatform**. Selecciona la plantilla **App** y pulsa **Next**.
3. Rellena las opciones:

| Opción | Qué poner |
| --- | --- |
| Product Name | `MiPrimeraApp` |
| Team | None |
| Organization Identifier | `com.tunombre` (el mismo de la lección anterior) |
| Testing System | None |
| Storage | None |

4. Pulsa **Next**, guárdalo en `curso-swift/modulo-0` y pulsa **Create**.

*Multiplatform* significa que **un único proyecto produce la app para iPhone, iPad y Mac**. El mismo código, adaptado a cada pantalla.

## Ajustar versiones: lo que hará siempre este curso

Como en la lección anterior, pulsa el icono azul del proyecto, arriba a la izquierda, y selecciona el target `MiPrimeraApp`. Haz tres cosas:

1. En la pestaña **General**, apartado **Supported Destinations**, deja **iPhone**, **iPad** y **Mac**. Si aparece alguna más (por ejemplo, Apple Vision), selecciónala y quítala con el botón **−**.
2. En la misma pestaña, apartado **Minimum Deployments**, pon **iOS 18.0** y **macOS 15.0**. Es la versión más antigua de cada sistema en la que podrá instalarse tu app.
3. En la pestaña **Build Settings**, busca `Swift Language Version` y elige **Swift 6**.

> [!nota] ¿Por qué no la versión más baja posible?
>
> Cuanto más antigua es la versión mínima, a más aparatos llega tu app, pero menos herramientas modernas puedes usar sin escribir alternativas para los sistemas viejos. iOS 18 y macOS 15 son el equilibrio que hemos elegido: abarcan la gran mayoría de aparatos en uso y nos dejan escribir SwiftUI actual sin parches.

## Ejecutarla en el simulador

En la barra de arriba, a la derecha del nombre del proyecto, hay un selector con el **destino**: dónde se va a ejecutar la app. Púlsalo y elige un iPhone de la lista de simuladores (cualquiera sirve). Luego pulsa <kbd>⌘</kbd> + <kbd>R</kbd>.

La primera vez tarda: Xcode compila la app y arranca el simulador, que es un iPhone completo funcionando dentro de tu Mac. Al terminar verás un icono de un globo terráqueo y el texto **Hello, world!** en el centro de la pantalla.

> [!consejo] El simulador es un iPhone de verdad
>
> Puedes volver a la pantalla de inicio (**Device → Home**, <kbd>⇧</kbd> + <kbd>⌘</kbd> + <kbd>H</kbd>) y verás el icono de tu app junto a Ajustes, Safari y compañía. Puedes girarlo con <kbd>⌘</kbd> + <kbd>←</kbd> y <kbd>⌘</kbd> + <kbd>→</kbd>. Prueba también a elegir un iPad en el selector de destino y ejecutar otra vez.

## Ejecutarla en tu Mac

Abre otra vez el selector de destino y elige **My Mac**. Pulsa <kbd>⌘</kbd> + <kbd>R</kbd>. Esta vez no hay simulador: la app se abre como una aplicación más de tu Mac, con su ventana, su icono en el Dock y su menú. Ciérrala con <kbd>⌘</kbd> + <kbd>Q</kbd>.

Acabas de ejecutar **el mismo código** en tres tipos de aparato.

## Echar un vistazo al código

En el navegador de la izquierda, abre `ContentView.swift`. Es la pantalla de la app:

```swift title="ContentView.swift"
import SwiftUI

struct ContentView: View {
    var body: some View {
        VStack {
            Image(systemName: "globe")
                .imageScale(.large)
                .foregroundStyle(.tint)
            Text("Hello, world!")
        }
        .padding()
    }
}

#Preview {
    ContentView()
}
```

Sin entrar en detalles, se lee casi como una descripción:

- `VStack` apila cosas en vertical (*vertical stack*).
- Dentro hay una imagen (`Image`) con el icono del globo y un texto (`Text`).
- Las líneas que empiezan por un punto, como `.imageScale(.large)`, ajustan lo que tienen encima: tamaño, color, márgenes.
- `#Preview` le dice a Xcode que muestre esa pantalla en el lienzo de la derecha.

Las palabras `struct`, `var`, `body` o `some View` son justo lo que aprenderás en los próximos módulos. Hoy no te hacen falta.

## Cambiar lo que muestra

Abre el lienzo si no lo ves (**Editor → Canvas**, <kbd>⌥</kbd> + <kbd>⌘</kbd> + <kbd>Intro</kbd>). Ahora cambia el texto:

```swift title="ContentView.swift"
Text("¡Hola! Esta es mi primera app")
```

Mira el lienzo: **se actualiza solo** mientras escribes, sin ejecutar nada. Ahora cambia el nombre del icono, `"globe"`, por `"star.fill"`. Cada nombre corresponde a uno de los miles de iconos de Apple, los **SF Symbols**.

Cuando te guste, pulsa <kbd>⌘</kbd> + <kbd>R</kbd> para verlo en el simulador.

> [!error] El lienzo dice que no puede mostrar la vista previa
>
> Pulsa el botón de reintentar del propio lienzo (o <kbd>⌥</kbd> + <kbd>⌘</kbd> + <kbd>P</kbd>). Si hay un error de escritura en el código, el lienzo no puede mostrar nada hasta que lo arregles: busca la marca roja en el editor.

> [!nota] ¿Y en mi propio iPhone?
>
> También se puede, con tu Apple ID gratuito y un cable o la misma red wifi. Lo veremos cuando tengas una app que merezca llevar en el bolsillo. Por ahora, el simulador hace todo lo que necesitas.

> [!resumen] En resumen
>
> La plantilla **Multiplatform → App** crea una app con SwiftUI para iPhone, iPad y Mac en un solo proyecto. En cada proyecto del curso: **Minimum Deployments** en iOS 18.0 y macOS 15.0 y **Swift Language Version** en Swift 6. El selector de destino elige dónde se ejecuta (un simulador o **My Mac**) y el lienzo muestra los cambios mientras escribes.

> [!ejercicio] Hazla tuya
>
> 1. Cambia el texto por un saludo con tu nombre.
> 2. Cambia el icono por otro: prueba `"heart.fill"`, `"swift"` o `"iphone"`.
> 3. Copia la línea del `Text` y pégala debajo, con otro texto. Mira en el lienzo cómo `VStack` los apila.
> 4. Ejecuta la app en un iPhone, en un iPad y en tu Mac, y fíjate en cómo se adapta a cada pantalla.
> 5. Bonus: busca la app **SF Symbols** en la web de desarrolladores de Apple. Es gratuita y te enseña todos los iconos con su nombre.

> [!nota] Esta lección en Kotlin
>
> [Tu primera app](/cursos/kotlin/primeros-pasos/tu-primera-app.html): la misma app, con Jetpack Compose en el emulador de Android.
