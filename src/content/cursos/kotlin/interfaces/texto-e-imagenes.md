---
titulo: "Texto, iconos e imágenes"
resumen: "Dar estilo al texto con la tipografía de Material (`MaterialTheme.typography`), negrita, cursiva y los colores del tema; añadir iconos de Material como recursos vectoriales y mostrarlos con `Icon`; y mostrar tus propias fotos con `Image` y `painterResource`."
minutos: 16
orden: 2
---

Casi todo lo que hay en una pantalla es texto, iconos o imágenes. En esta lección aprenderás a mostrar los tres y a darles estilo con el sistema de diseño de Google, **Material Design**, que es el que usa Compose.

## Texto con estilo

Crea el paquete `texto` y, dentro, el archivo `FichaDeReceta.kt`:

```kotlin title="FichaDeReceta.kt"
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun FichaDeReceta(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            "Café de olla",
            style = MaterialTheme.typography.headlineLarge,
            fontWeight = FontWeight.Bold
        )
        Text(
            "Receta de la abuela",
            style = MaterialTheme.typography.titleMedium,
            fontStyle = FontStyle.Italic,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            "Canela, piloncillo y café de grano, a fuego lento. El secreto está en no dejar que hierva.",
            textAlign = TextAlign.Center
        )
        Text(
            "Lectura: 2 minutos",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.primary
        )
    }
}

@Preview(showBackground = true)
@Composable
fun FichaDeRecetaPreview() {
    InterfacesTheme {
        FichaDeReceta()
    }
}
```

En Compose, el aspecto de un texto se elige con **parámetros con nombre** de `Text`, como aprendiste en [parámetros y argumentos](/cursos/kotlin/fundamentos/parametros-y-argumentos.html):

- `style = MaterialTheme.typography.headlineLarge` elige un **estilo de letra** del tema. No dices "tamaño 32", dices "titular grande", y el tema decide el tamaño.
- `fontWeight = FontWeight.Bold` y `fontStyle = FontStyle.Italic` ponen negrita y cursiva.
- `color = MaterialTheme.colorScheme.onSurfaceVariant` pinta el texto con un color secundario del tema: un gris que se ve bien tanto en modo claro como en oscuro. `primary` es el color principal de tu app.
- `textAlign = TextAlign.Center` centra las líneas de un texto largo. Un `Text` parte las líneas solo cuando no cabe.
- `horizontalAlignment = Alignment.CenterHorizontally` centra los textos dentro de la columna. Lo verás a fondo en la lección de organizar la pantalla.

## Los estilos de letra

Material agrupa sus estilos en cinco familias, cada una en tres tamaños (`Large`, `Medium` y `Small`):

| Familia | Para qué |
| --- | --- |
| `display…` | Números o textos enormes, muy pocas veces |
| `headline…` | El título de una pantalla |
| `title…` | Títulos de secciones y textos que destacan |
| `body…` | El texto normal (`bodyLarge` es el que se usa si no pones nada) |
| `label…` | Botones, etiquetas y detalles |

> [!consejo] Usa siempre los estilos
>
> Mucha gente agranda la letra del teléfono en **Ajustes → Pantalla → Tamaño de la fuente**. Los textos de Compose crecen con ese ajuste, porque sus tamaños se miden en `sp` (*scale-independent pixels*). Si usas los estilos del tema, tu app se lee bien para todo el mundo y además mantiene un aspecto coherente. Para probarlo, añade `fontScale = 2f` a una `@Preview`: `@Preview(showBackground = true, fontScale = 2f)`.

## Iconos de Material

Google ofrece miles de iconos gratuitos, los de **Material**. Android Studio los convierte en **recursos vectoriales**: archivos que se ven nítidos a cualquier tamaño. Vamos a añadir uno:

1. En el panel **Project**, haz clic derecho sobre `app → res` → **New → Vector Asset**.
2. En **Clip art**, pulsa el icono, busca `shopping cart` y elígelo.
3. En **Name**, escribe `carrito`. Pulsa **Next** y luego **Finish**.

Android Studio crea el archivo `res/drawable/carrito.xml`. Repite los pasos con `favorite` (llámalo `corazon`). Ahora ya puedes usarlos:

```kotlin title="IconosDeTienda.kt"
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun IconosDeTienda(modifier: Modifier = Modifier) {
    Column(modifier = modifier) {
        Icon(
            painter = painterResource(R.drawable.carrito),
            contentDescription = "Carrito",
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(48.dp)
        )
        Icon(
            painter = painterResource(R.drawable.corazon),
            contentDescription = "Favoritos",
            tint = Color.Red
        )
    }
}

@Preview(showBackground = true)
@Composable
fun IconosDeTiendaPreview() {
    InterfacesTheme {
        IconosDeTienda()
    }
}
```

- `R.drawable.carrito` es el nombre del recurso. **`R`** es una clase que Android Studio genera sola con todos los recursos de tu app (`R` de *resources*): cada archivo de `res/drawable` aparece en `R.drawable`. Por eso hay que importar `com.tunombre.interfaces.R`.
- `painterResource(…)` carga el recurso para dibujarlo, e `Icon` lo muestra pintado de un solo color (`tint`). Si no pones `tint`, usa el color del texto.
- `contentDescription` es lo que dirá **TalkBack**, el lector de pantalla de Android, a quien no puede ver el icono. Es obligatorio escribirlo: si el icono es solo decorativo, pon `null` y TalkBack lo saltará.
- `Modifier.size(48.dp)` le da un tamaño de 48 **dp**. Los `dp` (*density-independent pixels*) miden lo mismo en todas las pantallas, tengan los píxeles que tengan. Un icono mide 24 dp si no dices nada.

> [!nota] Los iconos no vienen incluidos
>
> Quizá veas en internet código con `Icons.Default.ShoppingCart`. Viene de unas bibliotecas de iconos de Compose que Google dejó de actualizar, y que además añadían miles de iconos a tu app aunque usaras tres. Lo recomendado hoy es lo que acabas de hacer: añadir solo los iconos que usas, como recursos. Si quieres la colección más nueva, **Material Symbols**, en [fonts.google.com/icons](https://fonts.google.com/icons) puedes descargar cada icono en formato **Android** y arrastrar el archivo a `res/drawable`.

## Tus propias imágenes

Para usar una foto tuya, cópiala a la carpeta de recursos:

1. Cambia el nombre del archivo a `playa.jpg`. Los nombres de recursos solo admiten **minúsculas, números y guiones bajos**: nada de espacios, guiones ni mayúsculas.
2. Arrástrala desde el Finder (o el Explorador de archivos) a `app → res → drawable` en Android Studio y acepta el diálogo.

```kotlin title="FotoDePlaya.kt"
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun FotoDePlaya(modifier: Modifier = Modifier) {
    Column(modifier = modifier) {
        Image(
            painter = painterResource(R.drawable.playa),
            contentDescription = "Una playa al atardecer"
        )
        Text("Vacaciones 2026", style = MaterialTheme.typography.titleMedium)
    }
}

@Preview(showBackground = true)
@Composable
fun FotoDePlayaPreview() {
    InterfacesTheme {
        FotoDePlaya()
    }
}
```

- `Image` muestra la foto con sus colores; `Icon`, en cambio, la pintaría de un solo color. Los dos usan `painterResource`.
- Una `Image` se encoge sola para caber en el espacio que tiene, sin deformarse. Si quieres que **llene** el espacio aunque se recorte algo, añade `contentScale = ContentScale.Crop`.
- `contentDescription` funciona igual que en los iconos: describe la foto para TalkBack, o `null` si es decorativa.

> [!error] `Unresolved reference: playa`
>
> `R.drawable.playa` solo existe si el archivo está en `res/drawable` con ese nombre exacto. Si el nombre tiene mayúsculas o guiones, Android Studio ni siquiera puede compilar: aparece un error en la pestaña **Build** indicando qué archivo tiene un nombre no válido.

> [!resumen] En resumen
>
> El aspecto de un `Text` se elige con parámetros: `style` (un estilo de `MaterialTheme.typography`), `fontWeight`, `fontStyle`, `color` (mejor del `MaterialTheme.colorScheme`) y `textAlign`. Usa los estilos para que el texto crezca con los ajustes del teléfono. Los iconos de Material se añaden como recursos con **Vector Asset** y se muestran con `Icon(painterResource(R.drawable.nombre), …)`. Tus fotos van en `res/drawable` y se muestran con `Image`. Ambos piden `contentDescription` para TalkBack.

> [!ejercicio] Practica
>
> 1. Haz una ficha de tu película favorita: título, año, director y una sinopsis de tres líneas, cada uno con un estilo distinto.
> 2. Añade tres iconos que tengan que ver con el tiempo (`wb_sunny`, `cloud`, `ac_unit`) y muéstralos en colores distintos.
> 3. Añade `contentScale = ContentScale.Crop` y `modifier = Modifier.size(200.dp)` a la `Image` de `FotoDePlaya`. ¿Qué pasa con la foto?
> 4. Prueba tu ficha con `fontScale = 2f` en la vista previa. ¿Se lee todo?

> [!nota] Esta lección en Swift
>
> [Texto, iconos e imágenes](/cursos/swift/interfaces/texto-e-imagenes.html): los estilos de letra de Apple, los iconos de SF Symbols, que vienen incluidos en el sistema, y las fotos del catálogo de recursos.
