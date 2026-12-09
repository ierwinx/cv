---
titulo: "Modificadores"
resumen: "Ajustar cualquier vista con modificadores: márgenes (`.padding`), fondos, formas (`.clipShape`), tamaños (`.frame`) y bordes. Por qué el orden de los modificadores cambia el resultado, y cómo se aplican también a tus propias vistas."
minutos: 14
orden: 3
---

En la lección anterior usaste modificadores para dar estilo al texto. Pero no son solo para texto: **cualquier vista** se puede ajustar con ellos, también las tuyas. En esta lección verás los más usados y la regla más importante: el orden.

## Cada modificador envuelve a la vista

Un modificador no cambia la vista que tiene encima: crea una **vista nueva que la envuelve**. Por eso se pueden encadenar, y por eso el orden importa. Míralo con dos textos que llevan los mismos modificadores en distinto orden:

```swift title="OrdenDeModificadores.swift"
import SwiftUI

struct OrdenDeModificadores: View {
    var body: some View {
        VStack {
            Text("Margen y luego fondo")
                .padding()
                .background(.yellow)

            Text("Fondo y luego margen")
                .background(.yellow)
                .padding()
        }
    }
}

#Preview {
    OrdenDeModificadores()
}
```

En el lienzo, el primer texto tiene un rectángulo amarillo **amplio**; el segundo, uno **ajustado** a las letras. Léelo de arriba abajo, capa a capa:

1. Primer texto: al texto se le añade un margen (`.padding()`), y **a todo eso** se le pone fondo. El fondo cubre también el margen.
2. Segundo texto: al texto se le pone fondo, y después se añade el margen alrededor. El margen queda fuera, transparente.

Cada modificador trabaja con **todo lo que tiene encima**. Si algo no se ve como esperabas, casi siempre es cuestión de orden.

## Los modificadores más usados

| Modificador | Qué hace |
| --- | --- |
| `.padding()` | Margen de 16 puntos (más o menos, según el aparato) por los cuatro lados |
| `.padding(.horizontal, 12)` | Margen solo a izquierda y derecha. También `.vertical`, `.top`, `.bottom`, `.leading`, `.trailing` |
| `.background(.yellow)` | Fondo de un color |
| `.background(.green, in: .capsule)` | Fondo con una forma: `.capsule`, `.circle`, `.rect(cornerRadius: 12)` |
| `.foregroundStyle(.white)` | Color del texto y de los iconos de dentro |
| `.frame(width: 100, height: 100)` | Tamaño fijo |
| `.frame(maxWidth: .infinity)` | Todo el ancho disponible |
| `.clipShape(.circle)` | Recorta la vista con una forma |
| `.border(.gray)` | Un borde fino |
| `.opacity(0.5)` | Transparencia, de 0 (invisible) a 1 |

Las medidas son **puntos**, no píxeles: un punto mide lo mismo en todas las pantallas de Apple, tengan los píxeles que tengan.

## Combinarlos

Con unos pocos modificadores se hacen piezas muy comunes. Una etiqueta de "Nuevo":

```swift title="EtiquetaNuevo.swift"
import SwiftUI

struct EtiquetaNuevo: View {
    var body: some View {
        Text("Nuevo")
            .font(.caption)
            .bold()
            .foregroundStyle(.white)
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
            .background(.green, in: .capsule)
    }
}

#Preview {
    EtiquetaNuevo()
}
```

Una tarjeta de aviso que ocupa todo el ancho:

```swift title="TarjetaDeAviso.swift"
import SwiftUI

struct TarjetaDeAviso: View {
    var body: some View {
        VStack {
            Text("Recuerda")
                .font(.headline)
            Text("Mañana cierra la tienda a las 14:00.")
        }
        .padding()
        .frame(maxWidth: .infinity)
        .background(.yellow.opacity(0.3), in: .rect(cornerRadius: 16))
        .padding()
    }
}

#Preview {
    TarjetaDeAviso()
}
```

- Los modificadores van **después de la llave de cierre** del `VStack`: se aplican a la pila entera, no a un texto.
- El primer `.padding()` separa los textos del borde de la tarjeta. `.frame(maxWidth: .infinity)` la estira a todo el ancho. El fondo, con esquinas redondeadas, cubre todo lo anterior. El último `.padding()` separa la tarjeta del borde de la pantalla.
- `.yellow.opacity(0.3)` es un amarillo transparente al 30 %.

Y una foto redonda, como las de perfil:

```swift title="FotoRedonda.swift"
import SwiftUI

struct FotoRedonda: View {
    var body: some View {
        Image("playa")
            .resizable()
            .scaledToFill()
            .frame(width: 120, height: 120)
            .clipShape(.circle)
            .accessibilityLabel("Foto de perfil")
    }
}

#Preview {
    FotoRedonda()
}
```

`.scaledToFill()` hace que la foto llene el marco aunque sobre por los lados; `.frame` fija un cuadrado de 120 puntos, y `.clipShape(.circle)` recorta lo que sobra con forma de círculo. Si cambias el orden y pones `.clipShape` antes que `.frame`, el círculo se calcula sobre la foto completa, que es mucho más grande.

## Modificadores en tus vistas

Tus vistas son vistas como las demás, así que también aceptan modificadores. Quien las **usa** decide su margen o su fondo:

```swift
VStack {
    EtiquetaNuevo()
    TarjetaDeAviso()
        .opacity(0.5)
}
```

Por eso es buena idea que una vista no añada márgenes por fuera de sí misma, salvo que siempre los necesite: así encaja en cualquier sitio.

> [!resumen] En resumen
>
> Un modificador crea una vista nueva que envuelve a la anterior, así que el orden importa: cada uno trabaja con todo lo que tiene encima. `.padding` añade márgenes, `.background` pone un fondo (con forma, si quieres), `.frame` fija o estira el tamaño, `.clipShape` recorta y `.foregroundStyle` colorea el contenido. Las medidas son puntos. Los modificadores sirven para cualquier vista, también para las tuyas.

> [!ejercicio] Practica
>
> 1. Haz tres etiquetas como `EtiquetaNuevo`: "Oferta" en rojo, "Agotado" en gris y "Envío gratis" en azul.
> 2. En `OrdenDeModificadores`, añade a cada texto un `.border(.red)` al final. ¿Qué rectángulo enmarca en cada caso?
> 3. Convierte `FotoRedonda` en una foto con esquinas redondeadas usando `.rect(cornerRadius: 24)`.
> 4. Añade un borde de color a la foto redonda. Pista: `.overlay(Circle().stroke(.orange, lineWidth: 4))` dibuja un círculo encima.

> [!nota] Esta lección en Kotlin
>
> [Modificadores](/cursos/kotlin/interfaces/modificadores.html): el mismo trabajo con `Modifier`. Ojo: en Compose, el mismo orden escrito da el resultado contrario, porque la cadena se lee de fuera hacia dentro.
