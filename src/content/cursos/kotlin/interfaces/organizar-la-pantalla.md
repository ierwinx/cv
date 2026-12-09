---
titulo: "Organizar la pantalla: filas y columnas"
resumen: "Colocar composables en vertical, en horizontal y unos encima de otros con `Column`, `Row` y `Box`; alinearlos y separarlos con `Alignment` y `Arrangement`; empujarlos con `Spacer` y `Modifier.weight`, separarlos con `HorizontalDivider` y desplazar lo que no cabe con `verticalScroll`."
minutos: 16
orden: 4
---

Ya sabes crear piezas sueltas: textos, iconos, imágenes, etiquetas. Una pantalla de verdad las **coloca**: el título arriba, un icono a la izquierda del texto, un número encima de una campana. En Compose todo eso se hace con tres contenedores, combinados unos dentro de otros.

| Contenedor | Coloca su contenido |
| --- | --- |
| `Column` | De arriba abajo (vertical) |
| `Row` | De izquierda a derecha (horizontal) |
| `Box` | Uno encima de otro, como capas |

Para los ejemplos de esta lección, añade con **Vector Asset** (como en la lección de [texto e imágenes](/cursos/kotlin/interfaces/texto-e-imagenes.html)) tres iconos más: `radio button unchecked` con el nombre `circulo`, `notifications` con el nombre `campana` y `account circle` con el nombre `persona`. Y crea el paquete `organizar`.

## Alinear y separar

Una `Column` acepta dos parámetros para colocar su contenido: `horizontalAlignment`, cómo se alinean los elementos de lado a lado, y `verticalArrangement`, cómo se reparten de arriba abajo. En una `Row` es al revés: `verticalAlignment` y `horizontalArrangement`.

```kotlin title="FilaDeTarea.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun FilaDeTarea(modifier: Modifier = Modifier) {
    Row(
        modifier = modifier.padding(16.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Icon(
            painter = painterResource(R.drawable.circulo),
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary
        )
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("Comprar leche")
            Text(
                "Hoy, 18:00",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Spacer(modifier = Modifier.weight(1f))
        Text("🔴")
    }
}

@Preview(showBackground = true)
@Composable
fun FilaDeTareaPreview() {
    InterfacesTheme {
        FilaDeTarea()
    }
}
```

- La fila es una `Row` con cuatro cosas: un icono, una `Column` con dos textos, un espacio y un emoji. Los contenedores se meten unos dentro de otros tanto como haga falta.
- `verticalAlignment = Alignment.CenterVertically` centra en vertical los elementos de la fila. **Sin él, se alinean arriba**: es el valor por defecto de `Row`. Otros valores: `Alignment.Top` y `Alignment.Bottom`.
- La `Column` de los textos no dice nada de alineación, así que los alinea por su **inicio** (la izquierda, en español), que es el valor por defecto de `Column`. Para centrarlos usarías `horizontalAlignment = Alignment.CenterHorizontally`, como en la ficha de receta.
- `Arrangement.spacedBy(12.dp)` deja 12 dp entre cada elemento. Sin él, quedan pegados.
- `Spacer(Modifier.weight(1f))` es un **espacio flexible**: `weight(1f)` le dice "ocupa todo el sitio libre", y así empuja el emoji hasta el borde derecho. `weight` solo existe dentro de una `Row` o una `Column`.

> [!consejo] *Start* y *end*, no izquierda y derecha
>
> Compose dice `Start` (inicio) y `End` (final) en lugar de izquierda y derecha, también en `padding(start = …)`. En idiomas que se escriben de derecha a izquierda, como el árabe, Compose da la vuelta a toda la pantalla sola, y tu "inicio" pasa a estar a la derecha.

## Capas con `Box`

`Box` pone su contenido **uno encima de otro**: el primero queda al fondo y el último, delante. Con `contentAlignment` eliges en qué punto se apilan, y con `Modifier.align` puedes colocar cada capa por separado:

```kotlin title="CampanaConAviso.kt"
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun CampanaConAviso(modifier: Modifier = Modifier) {
    Box(modifier = modifier, contentAlignment = Alignment.TopEnd) {
        Icon(
            painter = painterResource(R.drawable.campana),
            contentDescription = "Avisos",
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(48.dp)
        )
        Text(
            "3",
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            color = Color.White,
            modifier = Modifier
                .background(Color.Red, CircleShape)
                .padding(horizontal = 6.dp, vertical = 2.dp)
        )
    }
}

@Preview(showBackground = true)
@Composable
fun CampanaConAvisoPreview() {
    InterfacesTheme {
        CampanaConAviso()
    }
}
```

La campana va al fondo y el círculo rojo con el número, encima, en la esquina de arriba a la derecha (`Alignment.TopEnd`). Otros valores: `TopStart` (el de por defecto), `Center`, `BottomStart`…

> [!nota] `Box` o `background`
>
> En la lección de modificadores pusiste fondos con `Modifier.background`. Es parecido a un `Box`, con una diferencia: con `background`, **manda el composable** y el fondo se ajusta a su tamaño; en un `Box`, todas las capas cuentan y el `Box` mide lo que la más grande. Para fondos, `background`; para capas que importan por igual, `Box`.

## Una pantalla completa

Combinando los tres contenedores se hace casi cualquier pantalla:

```kotlin title="PerfilDeUsuario.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun PerfilDeUsuario(modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Icon(
            painter = painterResource(R.drawable.persona),
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier.size(80.dp)
        )
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("Ana López", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Text("Se unió en 2024", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        HorizontalDivider()
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Cifra("128", "Tareas")
            Cifra("12", "Listas")
            Cifra("5", "Días seguidos")
        }
        Spacer(modifier = Modifier.weight(1f))
    }
}

@Composable
private fun Cifra(numero: String, texto: String) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Text(numero, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Text(texto, style = MaterialTheme.typography.labelMedium)
    }
}

@Preview(showBackground = true, heightDp = 500)
@Composable
fun PerfilDeUsuarioPreview() {
    InterfacesTheme {
        PerfilDeUsuario()
    }
}
```

- `fillMaxSize()` hace que la columna ocupe toda la pantalla, para que tenga espacio libre que repartir.
- `HorizontalDivider()` dibuja una línea fina de separación. Para una vertical, dentro de una fila, existe `VerticalDivider()`.
- `Arrangement.SpaceBetween` reparte el espacio libre **entre** los elementos de la fila: el primero pegado al inicio, el último al final y el del medio, centrado.
- Las tres cifras eran iguales salvo por el texto, así que van en un composable aparte, `Cifra`. Es `private` porque solo se usa en este archivo, como las funciones auxiliares de [Fundamentos](/cursos/kotlin/fundamentos/).
- El `Spacer` del final empuja todo el contenido hacia arriba. En una `Column` ya está arriba por defecto, pero el `Spacer` te deja añadir cosas debajo, pegadas al borde inferior.
- `heightDp = 500` da a la vista previa un alto fijo, para ver la pantalla entera y no solo su contenido.

## Cuando no cabe: `verticalScroll`

Una `Column` no se desplaza: si su contenido es más alto que la pantalla, lo que sobra queda fuera. Para que se pueda desplazar con el dedo, añádele un modificador:

```kotlin
Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
    PerfilDeUsuario()
    TarjetaDeAviso()
    TarjetaDeAviso()
}
```

`rememberScrollState()` guarda hasta dónde se ha desplazado. La palabra `remember` es la protagonista de la próxima lección. Para listas largas de elementos parecidos hay una herramienta mejor, `LazyColumn`, que verás en la lección de listas.

> [!resumen] En resumen
>
> `Column` apila en vertical, `Row` en horizontal y `Box` en capas. Se anidan unos dentro de otros. Los alineas con `horizontalAlignment` (en `Column`), `verticalAlignment` (en `Row`) o `contentAlignment` (en `Box`), y los separas con `Arrangement.spacedBy(…)` o `Arrangement.SpaceBetween`. Por defecto, `Column` alinea al inicio y `Row` arriba. `Spacer(Modifier.weight(1f))` ocupa el espacio libre y empuja lo demás; `HorizontalDivider()` dibuja una línea. Si el contenido no cabe, `Modifier.verticalScroll(rememberScrollState())` lo hace desplazable.

> [!ejercicio] Practica
>
> 1. Cambia el emoji de `FilaDeTarea` por un `Text("Alta")` con el estilo de la `EtiquetaNuevo` de la lección anterior.
> 2. En `CampanaConAviso`, mueve el número a la esquina de abajo a la izquierda.
> 3. Quita `verticalAlignment` de la `Row` de `FilaDeTarea` y mira la vista previa. ¿Dónde quedan el icono y el emoji?
> 4. Diseña la tarjeta de un contacto: foto redonda a la izquierda, nombre y teléfono a su derecha (uno debajo de otro) y un icono de teléfono (`call`) pegado al borde derecho.

> [!nota] Esta lección en Swift
>
> [Organizar la pantalla: pilas](/cursos/swift/interfaces/organizar-la-pantalla.html): lo mismo con `VStack`, `HStack` y `ZStack`. En SwiftUI, las pilas centran su contenido por defecto y `Spacer()` ocupa solo el espacio libre.
