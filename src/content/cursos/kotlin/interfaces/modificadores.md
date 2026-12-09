---
titulo: "Modificadores"
resumen: "Ajustar cualquier composable con `Modifier`: márgenes (`padding`), fondos con forma, tamaños (`size`, `fillMaxWidth`), recortes (`clip`) y bordes. Por qué el orden de la cadena cambia el resultado, y cómo recibir un `modifier` en tus propios composables."
minutos: 15
orden: 3
---

En las lecciones anteriores ya apareció `Modifier`: el `modifier` que reciben los composables, el `Modifier.size(48.dp)` de los iconos. En esta lección verás qué es, los modificadores más usados y la regla más importante: el orden.

## Una cadena de ajustes

Un `Modifier` es una **cadena de ajustes** que se le pasa a un composable: márgenes, fondo, tamaño, forma. Se empieza con `Modifier` y se añaden eslabones con un punto. Míralo con dos textos que llevan los mismos ajustes en distinto orden:

```kotlin title="OrdenDeModificadores.kt"
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun OrdenDeModificadores(modifier: Modifier = Modifier) {
    Column(modifier = modifier) {
        Text(
            "Fondo y luego margen",
            modifier = Modifier
                .background(Color.Yellow)
                .padding(16.dp)
        )
        Text(
            "Margen y luego fondo",
            modifier = Modifier
                .padding(16.dp)
                .background(Color.Yellow)
        )
    }
}

@Preview(showBackground = true)
@Composable
fun OrdenDeModificadoresPreview() {
    InterfacesTheme {
        OrdenDeModificadores()
    }
}
```

En la vista previa, el primer texto tiene un rectángulo amarillo **amplio**; el segundo, uno **ajustado** a las letras. La cadena se lee **de fuera hacia dentro**, eslabón a eslabón:

1. Primer texto: primero se pinta el fondo, y **dentro** de ese fondo se deja un margen antes de llegar al texto. El fondo cubre también el margen.
2. Segundo texto: primero se deja un margen, transparente, y dentro se pinta el fondo, pegado al texto.

Cada eslabón afecta a **todo lo que viene después**. Si algo no se ve como esperabas, casi siempre es cuestión de orden.

## Los modificadores más usados

| Modificador | Qué hace |
| --- | --- |
| `padding(16.dp)` | Margen por los cuatro lados |
| `padding(horizontal = 12.dp)` | Margen solo a izquierda y derecha. También `vertical`, `start`, `end`, `top`, `bottom` |
| `background(Color.Yellow)` | Fondo de un color |
| `background(Color.Green, CircleShape)` | Fondo con una forma: `CircleShape`, `RoundedCornerShape(12.dp)` |
| `size(100.dp)` | Tamaño fijo (cuadrado). También `size(width = …, height = …)` |
| `fillMaxWidth()` | Todo el ancho disponible |
| `clip(CircleShape)` | Recorta con una forma |
| `border(1.dp, Color.Gray)` | Un borde |
| `alpha(0.5f)` | Transparencia, de 0 (invisible) a 1 |

Las medidas van en **dp**, que miden lo mismo en todas las pantallas, tengan los píxeles que tengan. `16.dp` es una propiedad de extensión sobre `Int`, como las que viste en la lección de [extensiones](/cursos/kotlin/objetos/extensiones.html).

El color del texto no es un modificador: es el parámetro `color` de `Text`, como viste en la lección anterior.

## Combinarlos

Con unos pocos modificadores se hacen piezas muy comunes. Una etiqueta de "Nuevo":

```kotlin title="EtiquetaNuevo.kt"
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun EtiquetaNuevo(modifier: Modifier = Modifier) {
    Text(
        "Nuevo",
        style = MaterialTheme.typography.labelMedium,
        fontWeight = FontWeight.Bold,
        color = Color.White,
        modifier = modifier
            .background(Color(0xFF2E7D32), CircleShape)
            .padding(horizontal = 12.dp, vertical = 6.dp)
    )
}

@Preview(showBackground = true)
@Composable
fun EtiquetaNuevoPreview() {
    InterfacesTheme {
        EtiquetaNuevo()
    }
}
```

- `Color(0xFF2E7D32)` es un verde escrito en hexadecimal: `FF` es la opacidad (total) y `2E7D32`, el color. `Color` también trae algunos con nombre: `Color.Red`, `Color.White`…
- `CircleShape` sobre algo más ancho que alto da una **píldora**: los extremos quedan redondos.
- La cadena empieza con `modifier`, el parámetro, en lugar de `Modifier`. Lo explicamos en un momento.

Una tarjeta de aviso que ocupa todo el ancho:

```kotlin title="TarjetaDeAviso.kt"
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun TarjetaDeAviso(modifier: Modifier = Modifier) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier
            .padding(16.dp)
            .fillMaxWidth()
            .background(Color.Yellow.copy(alpha = 0.3f), RoundedCornerShape(16.dp))
            .padding(16.dp)
    ) {
        Text("Recuerda", style = MaterialTheme.typography.titleMedium)
        Text("Mañana cierra la tienda a las 14:00.")
    }
}

@Preview(showBackground = true)
@Composable
fun TarjetaDeAvisoPreview() {
    InterfacesTheme {
        TarjetaDeAviso()
    }
}
```

De fuera hacia dentro: un margen que separa la tarjeta del borde de la pantalla, todo el ancho que queda, el fondo amarillo con esquinas redondeadas y, dentro del fondo, otro margen que separa los textos del borde. `Color.Yellow.copy(alpha = 0.3f)` es una **copia** del amarillo con un 30 % de opacidad: el mismo `copy` de las `data class`.

Y una foto redonda, como las de perfil:

```kotlin title="FotoRedonda.kt"
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun FotoRedonda(modifier: Modifier = Modifier) {
    Image(
        painter = painterResource(R.drawable.playa),
        contentDescription = "Foto de perfil",
        contentScale = ContentScale.Crop,
        modifier = modifier
            .size(120.dp)
            .clip(CircleShape)
    )
}

@Preview(showBackground = true)
@Composable
fun FotoRedondaPreview() {
    InterfacesTheme {
        FotoRedonda()
    }
}
```

`size(120.dp)` fija un cuadrado de 120 dp, `ContentScale.Crop` hace que la foto lo llene aunque sobre por los lados, y `clip(CircleShape)` recorta lo que sobra con forma de círculo.

## El `modifier` de tus composables

Todos tus composables reciben `modifier: Modifier = Modifier`, y ahora entiendes para qué: quien **usa** la pieza decide su margen, su tamaño o su fondo, desde fuera.

```kotlin
Column {
    EtiquetaNuevo(modifier = Modifier.padding(8.dp))
    TarjetaDeAviso(modifier = Modifier.alpha(0.5f))
}
```

Para que funcione, la pieza tiene que **usarlo**, y en el lugar correcto:

- Se aplica al composable **de más afuera** (la `Column` de la tarjeta, el `Text` de la etiqueta), nunca a uno de dentro.
- Se pone **al principio** de la cadena (`modifier.padding(…)`), para que los ajustes de fuera vayan por fuera.
- Se usa **una sola vez**. Los composables de dentro empiezan su propia cadena con `Modifier`.

Es una convención de Compose que verás en todas sus piezas: `Text`, `Image` y `Column` también tienen su parámetro `modifier`.

> [!resumen] En resumen
>
> Un `Modifier` es una cadena de ajustes que se lee de fuera hacia dentro, así que el orden importa: cada eslabón afecta a todo lo que viene después. `padding` añade márgenes, `background` pone un fondo (con forma, si quieres), `size` y `fillMaxWidth` fijan o estiran el tamaño, `clip` recorta y `border` dibuja un borde. Las medidas van en `dp`. Cada composable tuyo recibe un `modifier` y lo aplica al principio de la cadena de su elemento de más afuera.

> [!ejercicio] Practica
>
> 1. Haz tres etiquetas como `EtiquetaNuevo`: "Oferta" en rojo, "Agotado" en gris y "Envío gratis" en azul. Mejor aún: una sola `Etiqueta(texto, color)` con parámetros.
> 2. En `OrdenDeModificadores`, añade a cada texto un `.border(1.dp, Color.Red)` al final de la cadena. ¿Qué rectángulo enmarca en cada caso?
> 3. Convierte `FotoRedonda` en una foto con esquinas redondeadas usando `RoundedCornerShape(24.dp)`.
> 4. Añade un borde de color a la foto redonda: `.border(4.dp, Color(0xFFFF9800), CircleShape)` después del `clip`.

> [!nota] Esta lección en Swift
>
> [Modificadores](/cursos/swift/interfaces/modificadores.html): en SwiftUI cada modificador envuelve a la vista que tiene encima, así que la cadena se lee al revés que en Compose: `.padding().background(.yellow)` pinta un fondo amplio.
