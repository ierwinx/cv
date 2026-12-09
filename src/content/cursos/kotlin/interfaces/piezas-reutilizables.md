---
titulo: "Composables reutilizables"
resumen: "Partir una pantalla en composables pequeños que reciben datos y acciones, elevar el estado para que una pieza cambie el estado de su pantalla (valor y lambda), crear contenedores que reciben contenido con `@Composable () -> Unit` y previsualizar piezas con estado."
minutos: 17
orden: 8
---

Las pantallas crecen deprisa. La lista de contactos de la lección anterior ya era una función larga, con una fila entera escrita dentro de `items`. Igual que partías un programa en funciones, una pantalla se parte en **composables pequeños**, cada uno con su nombre, que se pueden reutilizar. En esta lección harás una pantalla para valorar un restaurante con tres piezas propias. Crea el paquete `piezas` y añade con **Vector Asset** los iconos `star` (`estrella`) y `star outline` (`estrella_borde`) si no los tienes de la lección anterior.

## Piezas con datos y acciones

La pieza más sencilla recibe datos, como el `Saludo` de la primera lección. Pero también puede recibir **qué hacer**: una lambda, igual que un `Button`.

```kotlin title="BotonGrande.kt"
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun BotonGrande(
    titulo: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    alPulsar: () -> Unit
) {
    Button(
        onClick = alPulsar,
        enabled = enabled,
        modifier = modifier.fillMaxWidth()
    ) {
        Text(titulo, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 8.dp))
    }
}

@Preview(showBackground = true)
@Composable
fun BotonGrandePreview() {
    InterfacesTheme {
        BotonGrande(titulo = "Enviar") {
            println("Enviado")
        }
    }
}
```

- `alPulsar: () -> Unit` es un parámetro de tipo función: "algo que no recibe nada y no devuelve nada", como en [closures y lambdas](/cursos/kotlin/fundamentos/closures-y-lambdas.html).
- `onClick = alPulsar` le pasa esa función al botón como acción.
- La acción va **la última**, después de `modifier` y `enabled`, para que quien use la pieza pueda escribirla detrás de los paréntesis: `BotonGrande(titulo = "Enviar") { … }`. Igual que con los botones de Compose.
- `enabled` se pasa al `Button` de dentro. En Compose, una pieza solo hace lo que sus parámetros permiten: si quieres poder desactivarla, tiene que recibirlo.

La pieza no sabe qué hace el botón, ni le importa. Solo sabe cómo se ve. Por eso sirve en cualquier pantalla.

## Cambiar el estado de la pantalla: elevar el estado

Ahora, una pieza para valorar con estrellas. Al tocar la tercera estrella, la valoración pasa a ser 3. Pero ¿dónde vive esa valoración? Si la pieza tuviera su propio `remember`, la pantalla que la usa no se enteraría del valor elegido.

La regla es que cada dato viva en **un solo sitio**: la pantalla. La pieza no guarda nada: recibe el **valor** que debe mostrar y una **lambda** para avisar del valor nuevo. Exactamente como el `Switch` de la lección de controles:

```kotlin title="Estrellas.kt"
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun Estrellas(
    valor: Int,
    alCambiar: (Int) -> Unit,
    modifier: Modifier = Modifier,
    maximo: Int = 5
) {
    Row(modifier = modifier) {
        for (numero in 1..maximo) {
            IconButton(onClick = { alCambiar(numero) }) {
                Icon(
                    painter = painterResource(
                        if (numero <= valor) R.drawable.estrella else R.drawable.estrella_borde
                    ),
                    contentDescription = "$numero estrellas",
                    tint = Color(0xFFFFB300),
                    modifier = Modifier.size(32.dp)
                )
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun EstrellasPreview() {
    var valor by remember { mutableIntStateOf(3) }
    InterfacesTheme {
        Estrellas(valor = valor, alCambiar = { valor = it })
    }
}
```

- `valor: Int` es lo que la pieza muestra. No lo puede cambiar: es un parámetro.
- `alCambiar: (Int) -> Unit` es la lambda con la que avisa: "han tocado la estrella 3". Quien la usa decide qué hacer con ese número; casi siempre, guardarlo en su estado.
- `for (numero in 1..maximo)` crea un botón por estrella. Un bucle normal, dentro de un composable.
- `maximo: Int = 5` es un parámetro con valor por defecto: puedes cambiarlo o dejarlo.

Esto se llama **elevar el estado** (*state hoisting*): sacar el estado de la pieza y subirlo a quien la usa. Una pieza así se llama **sin estado** (*stateless*), y tiene ventajas: se reutiliza en cualquier sitio, se prueba fácilmente y nunca se desincroniza con la pantalla.

Para previsualizarla hace falta un estado: la función de vista previa es un composable más, así que puede tener su `remember`. Activa el modo interactivo y toca las estrellas.

> [!consejo] ¿Dónde va el estado?
>
> Pregúntate: **¿quién necesita este dato?** Súbelo hasta el composable más bajo que sea común a todos los que lo leen o lo cambian. Si solo lo usa una pieza, puede vivir en ella con `remember`. Si lo usan la pieza y la pantalla, va en la pantalla, y la pieza recibe valor y lambda.

## Contenedores: piezas que reciben contenido

Algunas piezas no muestran datos, sino **otros composables**: una tarjeta con un título y lo que quieras dentro. Como `Column`, que recibe su contenido en una lambda. Las tuyas también pueden:

```kotlin title="Seccion.kt"
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun Seccion(
    titulo: String,
    modifier: Modifier = Modifier,
    contenido: @Composable () -> Unit
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(12.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(titulo, style = MaterialTheme.typography.titleMedium)
        contenido()
    }
}

@Preview(showBackground = true)
@Composable
fun SeccionPreview() {
    InterfacesTheme {
        Seccion(titulo = "Horario") {
            Text("Lunes a viernes, de 9:00 a 18:00")
            Text("Sábados, de 10:00 a 14:00")
        }
    }
}
```

- `contenido: @Composable () -> Unit` es una lambda **componible**: dentro se pueden llamar composables. Es el mismo tipo de parámetro que tienen `Column`, `Row` o `Button` para su contenido.
- En el cuerpo, `contenido()` la ejecuta, y lo que emite queda colocado en la columna, debajo del título.
- Va la última, para escribirla detrás de los paréntesis.
- `surfaceVariant` es un gris suave del tema, que se adapta al modo oscuro.

## La pantalla completa

Con las tres piezas, la pantalla se lee casi como un índice:

```kotlin title="ResenaDeRestaurante.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun ResenaDeRestaurante(modifier: Modifier = Modifier) {
    var valoracion by rememberSaveable { mutableIntStateOf(3) }
    var recomendar by rememberSaveable { mutableStateOf(true) }
    var enviada by rememberSaveable { mutableStateOf(false) }

    Column(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Seccion(titulo = "Tu valoración") {
            Estrellas(valor = valoracion, alCambiar = { valoracion = it })
            Text(textoDeValoracion(valoracion), color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Seccion(titulo = "¿Lo recomiendas?") {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Recomendar a mis amigos", modifier = Modifier.weight(1f))
                Switch(checked = recomendar, onCheckedChange = { recomendar = it })
            }
        }
        BotonGrande(
            titulo = if (enviada) "¡Gracias!" else "Enviar reseña",
            enabled = valoracion != 0 && !enviada
        ) {
            enviada = true
        }
    }
}

private fun textoDeValoracion(valoracion: Int) = when (valoracion) {
    0 -> "Sin valorar"
    1, 2 -> "Mejorable"
    3, 4 -> "Bueno"
    else -> "¡Excelente!"
}

@Preview(showBackground = true)
@Composable
fun ResenaDeRestaurantePreview() {
    InterfacesTheme {
        ResenaDeRestaurante()
    }
}
```

- La pantalla es la **dueña** de los datos: los tres estados viven aquí.
- A `Estrellas` le da la valoración y una lambda que la cambia. Cuando tocas una estrella, cambia el estado de la pantalla, y por eso el texto de debajo se actualiza: hay una sola valoración, compartida.
- `textoDeValoracion` es una función normal, privada, que convierte el número en palabras con un `when`. No es `@Composable`: no emite nada, solo calcula. Sacar estos cálculos de la pantalla la mantiene corta y legible.

> [!resumen] En resumen
>
> Parte las pantallas en composables pequeños. Un composable recibe datos como parámetros, acciones como lambdas (`alPulsar: () -> Unit`, la última) y contenido como lambdas componibles (`contenido: @Composable () -> Unit`). Cada dato vive en un solo sitio: el composable dueño lo guarda en su estado, y las piezas reciben el valor y una lambda para avisar del nuevo. Eso es **elevar el estado**, y hace las piezas reutilizables. Para previsualizar una pieza sin estado, crea el estado con `remember` en la función de vista previa.

> [!ejercicio] Practica
>
> 1. Usa `Estrellas` con `maximo = 10` en la pantalla. ¿Hay que cambiar algo más?
> 2. Añade a `Estrellas` un parámetro `color: Color = Color(0xFFFFB300)` y úsalo para pintar las estrellas.
> 3. Haz que tocar la estrella que ya está marcada como valoración la desmarque (la valoración baja a 0). ¿Lo cambias en `Estrellas` o en la pantalla?
> 4. Convierte la fila de la lista de contactos de la lección anterior en un composable `FilaDeContacto(contacto, alPulsarEstrella)`.

> [!nota] Esta lección en Swift
>
> [Vistas reutilizables](/cursos/swift/interfaces/piezas-reutilizables.html): las mismas piezas en SwiftUI, donde la pieza recibe un `@Binding` para cambiar el estado de la pantalla, y los contenedores usan `@ViewBuilder`.
