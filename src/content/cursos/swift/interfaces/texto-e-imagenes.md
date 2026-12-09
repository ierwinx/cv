---
titulo: "Texto, iconos e imágenes"
resumen: "Dar estilo al texto con los estilos de letra del sistema (`.font(.title)`), negrita, cursiva y colores; usar los miles de iconos de SF Symbols con `Image(systemName:)` y `Label`; y mostrar tus propias fotos desde el catálogo de recursos."
minutos: 15
orden: 2
---

Casi todo lo que hay en una pantalla es texto, iconos o imágenes. En esta lección aprenderás a mostrar los tres y a darles estilo, y conocerás de paso los **modificadores**, las líneas que empiezan con un punto.

## Texto con estilo

Crea un archivo nuevo de tipo **SwiftUI View** llamado `FichaDeReceta`:

```swift title="FichaDeReceta.swift"
import SwiftUI

struct FichaDeReceta: View {
    var body: some View {
        VStack {
            Text("Café de olla")
                .font(.largeTitle)
                .bold()
            Text("Receta de la abuela")
                .font(.title3)
                .italic()
                .foregroundStyle(.secondary)
            Text("Canela, piloncillo y café de grano, a fuego lento. El secreto está en no dejar que hierva.")
                .multilineTextAlignment(.center)
            Text("Lectura: 2 minutos")
                .font(.caption)
                .foregroundStyle(.tint)
        }
    }
}

#Preview {
    FichaDeReceta()
}
```

Cada línea que empieza con un punto, debajo de un `Text`, es un **modificador**: ajusta la vista que tiene encima. Se escriben uno debajo de otro, con sangría, y se aplican en orden.

- `.font(.largeTitle)` elige un **estilo de letra** del sistema. No dices "tamaño 34", dices "título grande", y el sistema decide el tamaño.
- `.bold()` e `.italic()` ponen negrita y cursiva.
- `.foregroundStyle(.secondary)` pinta el texto en el color secundario: un gris que se ve bien tanto en modo claro como en oscuro. `.tint` es el color principal de tu app (azul, si no lo cambias).
- `.multilineTextAlignment(.center)` centra las líneas de un texto largo. Un `Text` parte las líneas solo cuando no cabe.

## Los estilos de letra

Estos son los estilos que trae el sistema, de mayor a menor:

| Estilo | Para qué |
| --- | --- |
| `.largeTitle` | El título de una pantalla |
| `.title`, `.title2`, `.title3` | Títulos de secciones |
| `.headline` | Un texto que destaca, en negrita |
| `.body` | El texto normal (es el que se usa si no pones nada) |
| `.callout`, `.subheadline` | Texto algo más pequeño |
| `.footnote`, `.caption`, `.caption2` | Notas y detalles |

> [!consejo] Usa siempre los estilos
>
> Mucha gente agranda la letra del teléfono en **Ajustes → Accesibilidad**. Los estilos del sistema crecen con ese ajuste (se llama **Dynamic Type**) y un tamaño fijo no. Si usas estilos, tu app se lee bien para todo el mundo sin que hagas nada más. Para probarlo, pulsa el botón de **variantes** al pie del lienzo y elige **Dynamic Type Variants**.

## Iconos: SF Symbols

Apple trae miles de iconos, los **SF Symbols**, listos para usar con `Image(systemName:)`. Están diseñados para combinar con el texto: tienen sus mismos grosores y se ajustan con `.font` como si fueran letras.

```swift title="IconosDeTienda.swift"
import SwiftUI

struct IconosDeTienda: View {
    var body: some View {
        VStack {
            Image(systemName: "cart.fill")
                .font(.largeTitle)
                .foregroundStyle(.orange)
            Image(systemName: "heart.fill")
                .font(.title)
                .foregroundStyle(.red)
            Image(systemName: "cloud.sun.rain.fill")
                .font(.largeTitle)
                .symbolRenderingMode(.multicolor)
            Label("Carrito", systemImage: "cart")
            Label("Favoritos", systemImage: "heart")
                .font(.headline)
        }
    }
}

#Preview {
    IconosDeTienda()
}
```

- El nombre del icono va entre comillas. Muchos tienen versión rellena, terminada en `.fill`.
- `.font(.largeTitle)` lo agranda, igual que a un texto.
- `.symbolRenderingMode(.multicolor)` usa los colores propios del icono, si los tiene: el sol amarillo y las gotas azules.
- `Label` junta un icono y un texto, bien alineados. Lo usarás en listas, menús y botones.

Para encontrar nombres, descarga la app gratuita **SF Symbols** de la web de desarrolladores de Apple: tiene un buscador y te muestra el nombre exacto de cada icono.

## Tus propias imágenes

Para usar una foto tuya, primero hay que añadirla al proyecto:

1. En el navegador de la izquierda, abre `Assets` (el catálogo de recursos).
2. Arrastra una foto desde el Finder a la columna de la izquierda del catálogo.
3. Cámbiale el nombre a `playa`: es el nombre con el que la usarás en el código.

```swift title="FotoDePlaya.swift"
import SwiftUI

struct FotoDePlaya: View {
    var body: some View {
        VStack {
            Image("playa")
                .resizable()
                .scaledToFit()
                .accessibilityLabel("Una playa al atardecer")
            Text("Vacaciones 2026")
                .font(.headline)
        }
    }
}

#Preview {
    FotoDePlaya()
}
```

- `Image("playa")`, sin `systemName`, busca la imagen en el catálogo.
- Una imagen se muestra **a su tamaño real**: una foto de 4000 píxeles se sale de la pantalla. `.resizable()` le permite cambiar de tamaño, y `.scaledToFit()` la encoge hasta que cabe entera, sin deformarla. Con `.scaledToFill()`, en cambio, llena todo el espacio aunque se recorte algo.
- `.accessibilityLabel(…)` es lo que dirá **VoiceOver**, el lector de pantalla de Apple, a quien no puede ver la foto. Los SF Symbols ya traen su propia descripción; tus fotos no.

> [!error] La imagen no aparece
>
> Si el nombre no coincide con el del catálogo, SwiftUI no da error: simplemente no muestra nada, y en la consola aparece `No image named 'playa' found in asset catalog`. Revisa mayúsculas y espacios. Si la imagen es solo decorativa, usa `Image(decorative: "playa")` y VoiceOver la saltará.

> [!resumen] En resumen
>
> Los modificadores (`.font`, `.bold()`, `.foregroundStyle`…) ajustan la vista que tienen encima. Usa los estilos de letra del sistema (`.largeTitle`, `.headline`, `.body`, `.caption`…) para que el texto crezca con los ajustes de accesibilidad. Los iconos de SF Symbols se muestran con `Image(systemName:)` y se ajustan como texto; `Label` junta icono y texto. Tus fotos van en `Assets` y se muestran con `Image("nombre")`, `.resizable()` y `.scaledToFit()`, con una descripción para VoiceOver.

> [!ejercicio] Practica
>
> 1. Haz una ficha de tu película favorita: título, año, director y una sinopsis de tres líneas, cada uno con un estilo distinto.
> 2. Busca en la app SF Symbols tres iconos que tengan que ver con el tiempo (sol, nubes, nieve) y muéstralos en multicolor.
> 3. Cambia `.scaledToFit()` por `.scaledToFill()` en `FotoDePlaya`. ¿Qué pasa con la foto en el lienzo?
> 4. Prueba tu ficha con las variantes de Dynamic Type. ¿Se lee todo en el tamaño más grande?

> [!nota] Esta lección en Kotlin
>
> [Texto, iconos e imágenes](/cursos/kotlin/interfaces/texto-e-imagenes.html): la tipografía de Material, los iconos como recursos vectoriales y las fotos con `painterResource`.
