---
titulo: "Proyecto: la app de tareas"
resumen: "Conviertes tu lista de tareas de la terminal en una app de Android. El modelo del módulo de objetos se queda tal cual; encima, un `ViewModel` que publica el estado de la pantalla, una lista con secciones, deslizar para borrar, un botón flotante y una hoja para añadir tareas que muestra los errores del modelo."
minutos: 26
orden: 13
---

Al terminar el módulo de objetos te hice una promesa: cuando llegaras a Jetpack Compose, la terminal se sustituiría por pantallas con botones, pero `Tarea` y `ListaDeTareas` seguirían siendo los mismos. Ha llegado el momento de cumplirla. En este proyecto vas a convertir aquel programa en una **app de verdad** para Android.

No hay nada nuevo en esta lección. La novedad es ver cómo se combinan las piezas del módulo en una app completa.

## Qué hará la app

- Una lista con dos secciones: las tareas **pendientes**, ordenadas por prioridad, y las **completadas**.
- Tocar una tarea pendiente la marca como hecha.
- Deslizar una tarea hacia la izquierda la borra.
- Un botón flotante **+** abre una hoja para escribir una tarea nueva y elegir su prioridad.
- Si la tarea está vacía o repetida, la hoja muestra el mensaje de error del modelo y no se cierra.
- Al pie, cuántas tareas llevas completadas.

## El proyecto

Crea un proyecto nuevo, **Empty Activity**, con el nombre `Tareas`, en `curso-kotlin/modulo-4`, con **Minimum SDK** en API 35 y **Kotlin DSL**. Añade las dos bibliotecas de la lección del [modelo de la pantalla](/cursos/kotlin/interfaces/el-modelo-de-la-pantalla.html) (`lifecycle-viewmodel-compose` y `lifecycle-runtime-compose`), igual que allí, y con **Vector Asset** estos iconos: `add` (`mas`), `delete` (`basura`), `radio button unchecked` (`circulo`) y `check circle` (`hecha`).

La app tendrá cinco archivos, todos en el paquete `com.tunombre.tareas`:

| Archivo | Qué contiene |
| --- | --- |
| `Modelo.kt` | El modelo del módulo de objetos, sin cambios |
| `TareasViewModel.kt` | El `ViewModel` que conecta la lista con las pantallas |
| `PantallaDeTareas.kt` | La pantalla principal y sus filas |
| `NuevaTarea.kt` | La hoja para añadir tareas |
| `MainActivity.kt` | El punto de partida (ya existe) |

## 1. El modelo, tal cual

Crea el archivo `Modelo.kt` y copia la parte de arriba de tu `Tareas.kt` del módulo de objetos, todo lo que hay bajo `// Modelo`, sin tocar una línea:

```kotlin title="Modelo.kt"
enum class Prioridad(val emoji: String) {
    BAJA("🟢"), MEDIA("🟡"), ALTA("🔴")
}

data class Tarea(val texto: String, val prioridad: Prioridad, val hecha: Boolean = false) {
    override fun toString() = "${if (hecha) "✅" else "⬜"} ${prioridad.emoji} $texto"
}

class ErrorDeLista(mensaje: String) : Exception(mensaje)

class ListaDeTareas {
    private val _tareas = mutableListOf<Tarea>()
    val tareas: List<Tarea>
        get() = _tareas

    val completadas: Int
        get() = _tareas.count { it.hecha }

    val pendientesPorPrioridad: List<Tarea>
        get() = _tareas
            .filter { !it.hecha }
            .sortedByDescending { it.prioridad }

    fun agregar(texto: String, prioridad: Prioridad) {
        if (texto.isEmpty()) throw ErrorDeLista("La tarea no puede estar vacía.")
        if (_tareas.any { it.texto == texto }) throw ErrorDeLista("Esa tarea ya está en la lista.")
        _tareas.add(Tarea(texto, prioridad))
    }

    fun completar(numero: Int) {
        val i = indice(numero)
        _tareas[i] = _tareas[i].copy(hecha = true)
    }

    fun borrar(numero: Int): Tarea = _tareas.removeAt(indice(numero))

    private fun indice(numero: Int): Int {
        if (numero - 1 !in _tareas.indices) {
            throw ErrorDeLista("Ese número no corresponde a ninguna tarea.")
        }
        return numero - 1
    }
}
```

Las listas de Compose necesitan una clave única por tarea. ¿Cuál? La regla del modelo ya la da: **no puede haber dos tareas con el mismo texto**, así que el texto sirve de clave.

## 2. El `ViewModel`

`ListaDeTareas` es una clase pensada para la terminal: cambia por dentro su lista (`_tareas`) y trabaja con **números de tarea**, contando desde 1, porque es lo que escribía la persona en el menú. Compose, en cambio, necesita **valores nuevos** para enterarse de los cambios, y las pantallas trabajan con tareas: "completa esta". El `ViewModel` hace de **adaptador** entre los dos mundos:

```kotlin title="TareasViewModel.kt"
import androidx.lifecycle.ViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class EstadoDeTareas(
    val pendientes: List<Tarea> = emptyList(),
    val completadas: List<Tarea> = emptyList(),
    val total: Int = 0
)

class TareasViewModel : ViewModel() {
    private val lista = ListaDeTareas()
    private val _estado = MutableStateFlow(EstadoDeTareas())
    val estado: StateFlow<EstadoDeTareas> = _estado.asStateFlow()

    fun agregar(texto: String, prioridad: Prioridad) {
        lista.agregar(texto, prioridad)
        publicar()
    }

    fun completar(tarea: Tarea) {
        lista.completar(numeroDe(tarea))
        publicar()
    }

    fun borrar(tarea: Tarea) {
        lista.borrar(numeroDe(tarea))
        publicar()
    }

    private fun numeroDe(tarea: Tarea) = lista.tareas.indexOfFirst { it.texto == tarea.texto } + 1

    private fun publicar() {
        _estado.value = EstadoDeTareas(
            pendientes = lista.pendientesPorPrioridad,
            completadas = lista.tareas.filter { it.hecha },
            total = lista.tareas.size
        )
    }
}
```

- **`EstadoDeTareas`** reúne en una `data class` todo lo que la pantalla necesita mostrar: las pendientes (ya ordenadas por el modelo), las completadas y el total. Es el **estado de la pantalla** (*UI state*), y es lo que publica el `StateFlow`. Una sola clase con todo evita que la pantalla tenga que combinar varios flujos.
- **`lista`** es la `ListaDeTareas` de siempre, privada: solo el `ViewModel` la toca. Como el `ViewModel` sobrevive al girar el teléfono, la lista también.
- **`publicar()`** crea un `EstadoDeTareas` **nuevo** después de cada cambio, con los datos que calcula el modelo. Es la clave del proyecto: `lista.tareas` es siempre el mismo objeto, cambiado por dentro, y si lo publicáramos tal cual, el `StateFlow` no vería ningún cambio. `pendientesPorPrioridad` y `filter` devuelven listas nuevas.
- **`agregar`** deja pasar la `ErrorDeLista` tal cual: la hoja de tarea nueva la necesita para mostrar el mensaje. Si el modelo la lanza, `publicar()` no llega a ejecutarse, y el estado no cambia.
- **`completar`** y **`borrar`** convierten la tarea en su número con `numeroDe`, que busca su posición con `indexOfFirst` y le suma 1. Desde la pantalla solo se puede tocar una tarea que está en la lista, así que el error `"Ese número no corresponde a ninguna tarea."` no puede ocurrir. Si ocurriera, sería un error de programación, y es mejor que la app se cierre y lo veas a que lo esconda.

## 3. La pantalla principal

```kotlin title="PantallaDeTareas.kt"
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tunombre.tareas.R

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PantallaDeTareas(modelo: TareasViewModel = viewModel()) {
    val estado by modelo.estado.collectAsStateWithLifecycle()
    var mostrarNuevaTarea by rememberSaveable { mutableStateOf(false) }

    Scaffold(
        topBar = { TopAppBar(title = { Text("Mis tareas") }) },
        floatingActionButton = {
            FloatingActionButton(onClick = { mostrarNuevaTarea = true }) {
                Icon(painterResource(R.drawable.mas), contentDescription = "Nueva tarea")
            }
        }
    ) { relleno ->
        if (estado.total == 0) {
            Column(
                modifier = Modifier
                    .padding(relleno)
                    .fillMaxSize(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Text("No hay tareas", style = MaterialTheme.typography.titleLarge)
                Text("¡A descansar!", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        } else {
            LazyColumn(contentPadding = relleno) {
                if (estado.pendientes.isNotEmpty()) {
                    item { Encabezado("Pendientes") }
                    items(estado.pendientes, key = { it.texto }) { tarea ->
                        FilaDeslizable(alBorrar = { modelo.borrar(tarea) }) {
                            FilaDeTarea(tarea = tarea, alCompletar = { modelo.completar(tarea) })
                        }
                    }
                }
                if (estado.completadas.isNotEmpty()) {
                    item { Encabezado("Completadas") }
                    items(estado.completadas, key = { it.texto }) { tarea ->
                        FilaDeslizable(alBorrar = { modelo.borrar(tarea) }) {
                            FilaDeTarea(tarea = tarea, alCompletar = {})
                        }
                    }
                    item {
                        Text(
                            "Completaste ${estado.completadas.size} de ${estado.total}.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(16.dp)
                        )
                    }
                }
            }
        }
    }

    if (mostrarNuevaTarea) {
        NuevaTarea(
            alAgregar = { texto, prioridad -> modelo.agregar(texto, prioridad) },
            alCerrar = { mostrarNuevaTarea = false }
        )
    }
}

@Composable
private fun Encabezado(texto: String) {
    Text(
        texto,
        style = MaterialTheme.typography.titleSmall,
        color = MaterialTheme.colorScheme.primary,
        modifier = Modifier.padding(start = 16.dp, top = 16.dp, bottom = 4.dp)
    )
}

@Composable
private fun FilaDeslizable(alBorrar: () -> Unit, contenido: @Composable () -> Unit) {
    val estado = rememberSwipeToDismissBoxState()
    SwipeToDismissBox(
        state = estado,
        enableDismissFromStartToEnd = false,
        onDismiss = { alBorrar() },
        backgroundContent = {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(MaterialTheme.colorScheme.error)
                    .padding(horizontal = 20.dp),
                contentAlignment = Alignment.CenterEnd
            ) {
                Icon(
                    painterResource(R.drawable.basura),
                    contentDescription = "Borrar",
                    tint = MaterialTheme.colorScheme.onError
                )
            }
        }
    ) {
        contenido()
    }
}

@Composable
fun FilaDeTarea(tarea: Tarea, alCompletar: () -> Unit) {
    ListItem(
        leadingContent = {
            Icon(
                painterResource(if (tarea.hecha) R.drawable.hecha else R.drawable.circulo),
                contentDescription = null,
                tint = if (tarea.hecha) Color(0xFF2E7D32) else MaterialTheme.colorScheme.onSurfaceVariant
            )
        },
        headlineContent = {
            Text(
                tarea.texto,
                textDecoration = if (tarea.hecha) TextDecoration.LineThrough else null,
                color = if (tarea.hecha) MaterialTheme.colorScheme.onSurfaceVariant
                else MaterialTheme.colorScheme.onSurface
            )
        },
        trailingContent = { Text(tarea.prioridad.emoji) },
        modifier = Modifier.clickable(onClick = alCompletar)
    )
}
```

- **Las secciones** salen directamente del modelo del módulo de objetos: "Pendientes" usa `pendientesPorPrioridad`, que ya las ordenaba, y el pie cuenta las completadas, como el mensaje de despedida de la terminal. Cada sección solo aparece si tiene algo: dentro de una `LazyColumn` también puedes usar `if`.
- **Los encabezados** son filas sueltas (`item`) con el composable privado `Encabezado`.
- **Tocar una pendiente** llama a `modelo.completar`, y la tarea **salta** de sección: deja de estar en `pendientes` y pasa a `completadas`. No has escrito nada para moverla; la pantalla solo sigue al estado.
- **`FilaDeslizable`** es un contenedor (recibe `contenido: @Composable () -> Unit`, como la `Seccion` de la lección de composables reutilizables) que envuelve una fila con el deslizar para borrar de la lección de listas. Así no se repite en las dos secciones. `ListItem` ya tiene fondo propio, así que el rojo de detrás no se transparenta.
- **Sin tareas**, el `if` muestra un mensaje centrado en lugar de la lista vacía: Compose no tiene un equivalente de `ContentUnavailableView`, así que basta una `Column` con dos textos.
- **`FilaDeTarea`** recibe la tarea y una lambda. En las completadas, la lambda está vacía (`{}`): tocarlas no hace nada.

## 4. La hoja de tarea nueva

```kotlin title="NuevaTarea.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch

val Prioridad.nombre: String
    get() = when (this) {
        Prioridad.BAJA -> "Baja"
        Prioridad.MEDIA -> "Media"
        Prioridad.ALTA -> "Alta"
    }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NuevaTarea(alAgregar: (String, Prioridad) -> Unit, alCerrar: () -> Unit) {
    val texto = rememberTextFieldState()
    var prioridad by rememberSaveable { mutableStateOf(Prioridad.MEDIA) }
    var error by rememberSaveable { mutableStateOf<String?>(null) }
    val estadoDeHoja = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val ambito = rememberCoroutineScope()

    fun cerrar() {
        ambito.launch {
            estadoDeHoja.hide()
            alCerrar()
        }
    }

    fun agregar() {
        try {
            alAgregar(texto.text.toString(), prioridad)
            cerrar()
        } catch (e: ErrorDeLista) {
            error = e.message
        }
    }

    ModalBottomSheet(onDismissRequest = alCerrar, sheetState = estadoDeHoja) {
        Column(
            modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text("Nueva tarea", style = MaterialTheme.typography.titleLarge)
            OutlinedTextField(
                state = texto,
                label = { Text("¿Qué tienes que hacer?") },
                lineLimits = TextFieldLineLimits.SingleLine,
                onKeyboardAction = { agregar() },
                modifier = Modifier.fillMaxWidth()
            )
            SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                Prioridad.entries.forEachIndexed { indice, opcion ->
                    SegmentedButton(
                        selected = prioridad == opcion,
                        onClick = { prioridad = opcion },
                        shape = SegmentedButtonDefaults.itemShape(indice, Prioridad.entries.size)
                    ) {
                        Text("${opcion.emoji} ${opcion.nombre}")
                    }
                }
            }
            error?.let { mensaje ->
                Text(mensaje, color = MaterialTheme.colorScheme.error)
            }
            Row(
                modifier = Modifier.align(Alignment.End),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                TextButton(onClick = { cerrar() }) {
                    Text("Cancelar")
                }
                Button(onClick = { agregar() }) {
                    Text("Añadir")
                }
            }
        }
    }
}
```

- **`val Prioridad.nombre`** es una **propiedad de extensión** (lección de [extensiones](/cursos/kotlin/objetos/extensiones.html)) que le da a cada prioridad un nombre para la pantalla. El modelo solo tenía el emoji, que bastaba en la terminal. En lugar de cambiar el modelo, lo **ampliamos** desde fuera, en el archivo de la pantalla, que es quien lo necesita.
- **La hoja no valida nada.** El botón **Añadir** está siempre activo, y es el modelo quien decide: si la tarea está vacía o repetida, `alAgregar` lanza la `ErrorDeLista`, el `catch` guarda su `message` en el estado `error` y la hoja lo muestra en rojo, el mismo texto que salía en la terminal. Las reglas siguen viviendo en un solo sitio.
- **`error?.let { … }`** muestra el texto solo si hay un error, como aprendiste con los nulos.
- **`cerrar()`** baja la hoja con animación, como en la lección de cargar datos: `hide()` en una corrutina del ámbito de la hoja, y después `alCerrar()`. `skipPartiallyExpanded = true` hace que la hoja se abra entera, sin quedarse a media altura.
- **`onDismissRequest = alCerrar`**: si la persona arrastra la hoja hacia abajo, la hoja ya se ha ocultado sola, así que basta con avisar.

## 5. El punto de partida

Por último, abre `MainActivity.kt`, borra `Greeting` y `GreetingPreview`, y deja la actividad así:

```kotlin title="MainActivity.kt"
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.tunombre.tareas.ui.theme.TareasTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            TareasTheme {
                PantallaDeTareas()
            }
        }
    }
}
```

Ejecuta la app en el emulador. Añade "Comprar leche" con prioridad media, "Pagar la luz" con alta y "Regar las plantas" con baja: aparecen ordenadas, la roja arriba. Prueba con mala intención: añade una tarea vacía, repite "Comprar leche". Completa una, borra otra deslizando y **gira el teléfono**: todo sigue en su sitio. No debería romperse nunca.

## Antes y después

| Terminal (módulo de objetos) | App (este módulo) |
| --- | --- |
| Un menú de texto con números | Una lista que se toca y se desliza |
| `readlnOrNull()` para escribir | Una hoja con un campo y botones segmentados |
| `println` del mensaje de error | El mismo mensaje, en rojo, en la hoja |
| Las pendientes ordenadas al salir | Las pendientes ordenadas siempre a la vista |
| `Prioridad`, `Tarea`, `ListaDeTareas`, `ErrorDeLista` | **Los mismos**, más una propiedad de extensión |

Esa última fila es la lección más importante del curso hasta ahora: como separaste el modelo de la interfaz, cambiar la terminal por una app no ha tocado ni una regla.

## Repasa qué usaste

- **Composables** propios que reciben datos, lambdas y contenido (`FilaDeTarea`, `FilaDeslizable`, `NuevaTarea`).
- **Estado**: `rememberSaveable` y `rememberTextFieldState` para lo de cada pantalla, y un `ViewModel` con `StateFlow` para los datos de la app.
- **Controles**: `OutlinedTextField`, botones segmentados, `FloatingActionButton`.
- **Listas**: `LazyColumn`, `item`, `items` con clave, `ListItem`, `SwipeToDismissBox`.
- **Hojas y corrutinas**: `ModalBottomSheet` con su estado, `rememberCoroutineScope`.
- **El modelo de los módulos anteriores**: excepciones propias, propiedad de respaldo, extensiones.

> [!ejercicio] Retos
>
> 1. Haz que tocar una tarea completada la vuelva a marcar como pendiente. Necesitarás un método nuevo en `ListaDeTareas` (el reto 1 del proyecto del módulo de objetos) y otro en `TareasViewModel`.
> 2. Muestra en el título de la barra cuántas tareas quedan pendientes.
> 3. Añade a la barra un botón **Borrar completadas**, con un `AlertDialog` de confirmación antes de borrar.
> 4. Haz que la hoja recuerde la última prioridad elegida para la siguiente tarea. ¿Dónde tiene que vivir ese dato para sobrevivir a que la hoja se cierre?
> 5. Si cierras la app del todo (desde la lista de apps recientes), las tareas se pierden, aunque al girar el teléfono no. ¿Por qué? (Lo arreglarás en el módulo de datos.)

> [!resumen] Fin del módulo
>
> Ya sabes construir pantallas con Jetpack Compose: composables que describen la interfaz para unos datos, `Modifier`, filas y columnas, estado con `remember` y `rememberSaveable`, controles, listas, navegación con Navigation 3, hojas y diálogos, `ViewModel` con `StateFlow` y datos que se cargan con corrutinas sin congelar nada. Y has convertido tu programa de terminal en una app de Android sin tocar su modelo. En el siguiente módulo, tus apps aprenderán a **guardar datos** para que no se pierdan al cerrarlas, y a hablar con **internet**.

> [!nota] Esta lección en Swift
>
> [Proyecto: la app de tareas](/cursos/swift/interfaces/proyecto-app-de-tareas.html): la misma app para iPhone, iPad y Mac, con el modelo del módulo de objetos, un modelo `@Observable` y SwiftUI.
