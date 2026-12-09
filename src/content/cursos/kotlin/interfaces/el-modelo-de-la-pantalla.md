---
titulo: "El modelo de la pantalla: ViewModel"
resumen: "Sacar los datos y las reglas de la pantalla a un `ViewModel` que expone su estado con `StateFlow`: recogerlo en Compose con `collectAsStateWithLifecycle`, cambiarlo con `update`, obtener el modelo con `viewModel()` y por qué sobrevive al girar el teléfono."
minutos: 19
orden: 11
---

Hasta ahora, cada pantalla guardaba sus datos con `remember` y los cambiaba en las lambdas de sus botones. Para pantallas pequeñas está bien. Pero a medida que una app crece, las **reglas** (no admitir productos repetidos, calcular cuántos faltan, borrar los comprados) se mezclan con la descripción de la pantalla, y el composable se vuelve difícil de leer y de probar. Además, ya viste el otro problema: una lista guardada con `remember` se pierde al girar el teléfono.

Ya resolviste el primero una vez: en el [proyecto de tareas con tipos](/cursos/kotlin/objetos/proyecto-tareas-con-tipos.html) separaste el **modelo** de la **terminal**. Ahora harás lo mismo con las pantallas: los datos y sus reglas irán en una clase, el **`ViewModel`**, y la pantalla solo mostrará lo que el modelo tiene y le pedirá cosas. Y de paso, el segundo problema desaparece.

## Añadir las bibliotecas

Hacen falta dos bibliotecas de Jetpack más: una para obtener el `ViewModel` desde Compose y otra para recoger su estado. En `gradle/libs.versions.toml`, en `[libraries]`, añade:

```texto title="gradle/libs.versions.toml"
androidx-lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycleRuntimeKtx" }
androidx-lifecycle-runtime-compose = { group = "androidx.lifecycle", name = "lifecycle-runtime-compose", version.ref = "lifecycleRuntimeKtx" }
```

Usan la versión `lifecycleRuntimeKtx`, que ya estaba en el catálogo: son de la misma familia, *Lifecycle*, y conviene que vayan a la par. Después, en `build.gradle.kts (Module :app)`:

```kotlin title="build.gradle.kts (Module :app)"
dependencies {
    // …las que ya había
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
}
```

Pulsa **Sync Now**. Crea el paquete `modelo` para la lección.

## El modelo: un `ViewModel` con `StateFlow`

```kotlin
class CompraViewModel : ViewModel() {
    private val _productos = MutableStateFlow<List<Producto>>(emptyList())
    val productos: StateFlow<List<Producto>> = _productos.asStateFlow()

    fun agregar(nombre: String) {
        if (nombre.isEmpty() || _productos.value.any { it.nombre == nombre }) return
        _productos.update { it + Producto(nombre) }
    }
}
```

- `ViewModel` es una clase de Jetpack de la que **heredas**. Android se encarga de crearla y, lo más importante, de **conservarla** mientras la pantalla exista, también cuando se recrea la actividad al girar el teléfono.
- `MutableStateFlow` es un **flujo de estado**: un `Flow`, como los del [módulo de concurrencia](/cursos/kotlin/concurrencia/secuencias-asincronas.html), que siempre tiene un valor actual (`.value`) y avisa a quien lo escuche cada vez que cambia. Empieza con una lista vacía.
- `_productos` es privado y mutable; `productos` es público y de tipo `StateFlow`, que **no** se puede cambiar desde fuera. Es el patrón de la propiedad de respaldo que viste en [control de acceso](/cursos/kotlin/objetos/control-de-acceso.html): allí te prometí que lo verías en todos los `ViewModel`. `asStateFlow()` da una vista de solo lectura del mismo flujo.
- Los métodos aplican las reglas y cambian el estado con **`update { … }`**: recibe la lista actual (`it`) y devuelve la nueva. `it + Producto(nombre)` crea una lista **nueva** con un elemento más.

> [!aviso] Listas nuevas, no listas cambiadas
>
> Un `StateFlow` solo avisa cuando su valor pasa a ser **otro** distinto. Por eso guarda listas de solo lectura (`List`) y cada cambio crea una nueva (`+`, `map`, `filterNot`). Si guardaras una `MutableList` y le hicieras `add`, la lista sería la misma, cambiada por dentro, y la pantalla no se enteraría.

## La app de la compra

```kotlin title="ListaDeLaCompra.kt"
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tunombre.interfaces.ui.theme.InterfacesTheme
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

data class Producto(
    val nombre: String,
    val comprado: Boolean = false,
    val id: String = UUID.randomUUID().toString()
)

class CompraViewModel : ViewModel() {
    private val _productos = MutableStateFlow<List<Producto>>(emptyList())
    val productos: StateFlow<List<Producto>> = _productos.asStateFlow()

    fun agregar(nombre: String) {
        if (nombre.isEmpty() || _productos.value.any { it.nombre == nombre }) return
        _productos.update { it + Producto(nombre) }
    }

    fun alternar(producto: Producto) {
        _productos.update { lista ->
            lista.map { if (it.id == producto.id) it.copy(comprado = !it.comprado) else it }
        }
    }

    fun borrarComprados() {
        _productos.update { lista -> lista.filterNot { it.comprado } }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PantallaDeCompra(
    modifier: Modifier = Modifier,
    modelo: CompraViewModel = viewModel()
) {
    val productos by modelo.productos.collectAsStateWithLifecycle()
    val pendientes = productos.count { !it.comprado }
    val nuevo = rememberTextFieldState()

    fun agregar() {
        modelo.agregar(nuevo.text.toString())
        nuevo.clearText()
    }

    Scaffold(
        modifier = modifier,
        topBar = {
            TopAppBar(
                title = { Text("La compra") },
                actions = {
                    TextButton(
                        onClick = { modelo.borrarComprados() },
                        enabled = pendientes != productos.size
                    ) {
                        Text("Quitar comprados")
                    }
                }
            )
        }
    ) { relleno ->
        Column(modifier = Modifier.padding(relleno)) {
            Row(
                modifier = Modifier.padding(horizontal = 16.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(
                    state = nuevo,
                    label = { Text("Añadir producto") },
                    lineLimits = TextFieldLineLimits.SingleLine,
                    onKeyboardAction = { agregar() },
                    modifier = Modifier.weight(1f)
                )
                Button(onClick = { agregar() }, enabled = nuevo.text.isNotEmpty()) {
                    Text("Añadir")
                }
            }
            Text(
                "$pendientes por comprar",
                style = MaterialTheme.typography.labelLarge,
                modifier = Modifier.padding(16.dp)
            )
            LazyColumn {
                items(productos, key = { it.id }) { producto ->
                    FilaDeProducto(producto = producto, alPulsar = { modelo.alternar(producto) })
                }
            }
        }
    }
}

@Composable
fun FilaDeProducto(producto: Producto, alPulsar: () -> Unit) {
    ListItem(
        leadingContent = { Checkbox(checked = producto.comprado, onCheckedChange = { alPulsar() }) },
        headlineContent = {
            Text(
                producto.nombre,
                textDecoration = if (producto.comprado) TextDecoration.LineThrough else null,
                color = if (producto.comprado) MaterialTheme.colorScheme.onSurfaceVariant
                else MaterialTheme.colorScheme.onSurface
            )
        },
        modifier = Modifier.clickable(onClick = alPulsar)
    )
}

@Preview(showBackground = true)
@Composable
fun PantallaDeCompraPreview() {
    InterfacesTheme {
        PantallaDeCompra()
    }
}
```

Ponla en `MainActivity` (sin el `Scaffold` de la plantilla) y ejecútala. Añade unos productos, toca algunos para marcarlos y pulsa **Quitar comprados**. Ahora **gira el teléfono**: los productos siguen ahí.

## Cómo se conectan pantalla y modelo

**`modelo: CompraViewModel = viewModel()`**. La pantalla no crea el modelo con `CompraViewModel()`: se lo **pide** a Android con `viewModel()`. La primera vez, Android lo crea; las siguientes (al girar el teléfono, por ejemplo), devuelve **el mismo**, con sus datos. Va como parámetro con valor por defecto para que, si un día lo necesitas, puedas pasarle otro desde fuera.

**`collectAsStateWithLifecycle()`** recoge el `StateFlow` y lo convierte en un **estado de Compose**: cada vez que el flujo cambia, la pantalla se recompone con la lista nueva. Con `by`, `productos` se lee como una lista normal. El *lifecycle* del nombre significa que deja de escuchar cuando la app pasa a segundo plano, para no gastar batería en una pantalla que no se ve.

**La pantalla lee y le pide cosas**: lee `productos` y llama a `modelo.agregar(…)`, `modelo.alternar(…)` y `modelo.borrarComprados()`. No sabe cómo funcionan por dentro: si mañana cambias la regla de los repetidos, la pantalla ni se entera. El estado baja del modelo a la pantalla, y los eventos suben de la pantalla al modelo: el flujo de datos en un sentido, a lo grande.

**`pendientes`** se calcula en la pantalla a partir de `productos`, en cada recomposición. Es un cálculo barato, y así no hace falta otro flujo en el modelo.

**Las piezas reciben lo que necesitan.** `FilaDeProducto` recibe un `Producto` y una lambda, como las piezas de la lección de composables reutilizables. No necesita el modelo. Es la recomendación de Google: pasa el `ViewModel` solo a la pantalla, nunca a las piezas de dentro.

**El texto que se escribe se queda en la pantalla.** `nuevo` sigue siendo un `TextFieldState` de la pantalla: es un detalle de la interfaz (lo que hay escrito en el campo ahora), no un dato de la app. En el modelo va lo que importa aunque no hubiera pantalla: los productos y sus reglas.

Y algunos detalles nuevos:

- **`fun agregar()`** dentro del composable es una **función local**: solo existe dentro de `PantallaDeCompra`, y la usan el botón y el teclado.
- **`onKeyboardAction = { agregar() }`** se ejecuta cuando la persona pulsa el botón de aceptar del teclado.
- **`Checkbox`** es una casilla, con el patrón de siempre: `checked` y `onCheckedChange`.
- **`TextDecoration.LineThrough`** tacha el texto; `null`, nada.

> [!nota] ¿`StateFlow` o estado de Compose?
>
> Un `ViewModel` también podría guardar su estado con `mutableStateOf`, como un composable. Google recomienda `StateFlow` porque no depende de Compose: el mismo modelo sirve para cualquier pantalla y se prueba sin interfaz. Y como es un `Flow`, se combina con los flujos de Room, DataStore y las corrutinas que verás en el módulo de datos.

> [!consejo] ¿Cuándo crear un `ViewModel`?
>
> No todo necesita uno. Un contador o un formulario sencillo están bien con `rememberSaveable`. Crea un `ViewModel` cuando la pantalla tenga **reglas** (validar, calcular, combinar datos), cuando sus datos deban sobrevivir a que se recree la actividad o cuando vengan de fuera (internet, un archivo). Ahí es donde un `ViewModel` brilla: en la próxima lección cargará datos sin congelar la pantalla.

> [!resumen] En resumen
>
> Un `ViewModel` guarda los datos de una pantalla y sus reglas, y Android lo conserva aunque se recree la actividad. Expone su estado con un `StateFlow` público de solo lectura, respaldado por un `MutableStateFlow` privado que cambian sus métodos con `update { … }`, siempre con valores nuevos. La pantalla lo obtiene con `viewModel()`, recoge su estado con `collectAsStateWithLifecycle()` y le pide cosas llamando a sus métodos. Las piezas de dentro reciben solo datos y lambdas. Lo que es solo de la interfaz, como el texto de un campo, se queda en la pantalla.

> [!ejercicio] Practica
>
> 1. Haz que `agregar` ignore las mayúsculas al buscar repetidos: "Leche" y "leche" son el mismo producto. Pista: `it.nombre.equals(nombre, ignoreCase = true)`. ¿Has tenido que tocar la pantalla?
> 2. Haz que `agregar` ignore también los espacios del principio y del final con `trim()`.
> 3. Añade al modelo un método `borrar(producto)` y úsalo con el deslizar para borrar de la lección de listas.
> 4. Añade un `Switch` "Ordenar por nombre" con su estado en la pantalla, y muestra `productos.sortedBy { it.nombre }` cuando esté activado. ¿Debería ese ajuste estar en el modelo o en la pantalla? ¿Y si quisieras que se recordara al cerrar la app?

> [!nota] Esta lección en Swift
>
> [El modelo de la pantalla: @Observable](/cursos/swift/interfaces/el-modelo-de-la-pantalla.html): la misma app con una clase `@Observable`, que SwiftUI vigila sin flujos: basta con leer sus propiedades.
