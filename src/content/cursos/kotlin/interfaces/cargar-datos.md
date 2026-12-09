---
titulo: "Cargar datos sin congelar la pantalla"
resumen: "Unir Compose y las corrutinas: trabajo que empieza y se cancela con el composable (`LaunchedEffect`), corrutinas desde un botón con `rememberCoroutineScope`, y un `ViewModel` que carga datos con `viewModelScope` y muestra cargando, lista o error con una `sealed interface` y un `when`."
minutos: 20
orden: 12
---

En el módulo de concurrencia aprendiste a esperar sin bloquear, con funciones `suspend` y corrutinas. Allí te quedaron promesas pendientes: los ámbitos que te da Android (`viewModelScope` y `rememberCoroutineScope()`), que cancelan solos sus corrutinas, y una `sealed interface` con los estados de una carga (cargando, listo, error) sobre la que la pantalla haría un `when`. En la lección de hojas, además, quedó pendiente cerrar una hoja con animación. En esta lección se cumple todo. Crea el paquete `cargar` y añade con **Vector Asset** los iconos `check` (con el nombre `marca`) y `content copy` (`copiar`).

## Trabajo que empieza con el composable: `LaunchedEffect`

```kotlin title="CuentaAtras.kt"
import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme
import kotlinx.coroutines.delay

@Composable
fun CuentaAtras(modifier: Modifier = Modifier) {
    var segundos by remember { mutableIntStateOf(10) }
    var lanzamientos by remember { mutableIntStateOf(0) }

    LaunchedEffect(lanzamientos) {
        segundos = 10
        while (segundos > 0) {
            delay(1000)
            segundos--
        }
    }

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(24.dp)
    ) {
        AnimatedContent(targetState = segundos) { valor ->
            Text(
                if (valor > 0) "$valor" else "¡Despegue! 🚀",
                style = MaterialTheme.typography.displayLarge,
                fontWeight = FontWeight.Bold
            )
        }
        if (segundos == 0) {
            Button(onClick = { lanzamientos++ }) {
                Text("Otra vez")
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun CuentaAtrasPreview() {
    InterfacesTheme {
        CuentaAtras()
    }
}
```

En la vista previa interactiva o en el emulador, la cuenta baja de 10 a 0, un número por segundo, y al final aparece el botón **Otra vez**.

- **`LaunchedEffect(…) { … }`** lanza una corrutina **cuando el composable aparece** en pantalla. Dentro puedes llamar a funciones `suspend`, como `delay`. Y lo más importante: **cuando el composable desaparece, la corrutina se cancela sola**. No hay que acordarse de pararla.
- Al cancelarse, `delay` lanza una `CancellationException`, como viste en [cancelar tareas](/cursos/kotlin/concurrencia/cancelar-tareas.html), que termina la corrutina y el bucle con ella.
- El valor entre paréntesis es la **clave**: la corrutina **se reinicia** cada vez que la clave cambia. Si la anterior seguía en marcha, primero se cancela. Por eso el botón **Otra vez** solo suma uno a `lanzamientos`: la corrutina vuelve a empezar y pone los segundos a 10. Si quieres que se lance una sola vez, usa una clave que nunca cambie: `LaunchedEffect(Unit)`.
- La corrutina corre en el hilo principal, así que puede cambiar el estado directamente. Esperar con `delay` no congela la pantalla: mientras espera, el hilo principal sigue atendiendo toques.
- **`AnimatedContent(targetState = segundos) { valor -> … }`** anima el cambio de contenido: cada vez que `segundos` cambia, el número viejo se desvanece y entra el nuevo. La lambda recibe el valor que debe dibujar.

Si giras el teléfono a mitad de cuenta, empieza de nuevo: la actividad se recrea, y el composable con ella. Para un temporizador que sobreviva a eso, el tiempo debería vivir en un `ViewModel`.

`LaunchedEffect` es el sitio para lo que empieza con una pantalla y debe terminar con ella: un temporizador, una animación, escuchar un `Flow`.

## Corrutinas desde un botón: `rememberCoroutineScope`

La lambda de `onClick` es una función **normal**, sin `suspend`. Para esperar algo dentro, hace falta un ámbito donde lanzar una corrutina, como el `ambito.launch { … }` de la lección de [tareas](/cursos/kotlin/concurrencia/tareas.html). Compose te da uno:

```kotlin title="BotonCopiar.kt"
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun BotonCopiar(modifier: Modifier = Modifier) {
    var copiado by remember { mutableStateOf(false) }
    val ambito = rememberCoroutineScope()

    OutlinedButton(
        onClick = {
            ambito.launch {
                copiado = true
                delay(2000)
                copiado = false
            }
        },
        modifier = modifier
    ) {
        Icon(
            painterResource(if (copiado) R.drawable.marca else R.drawable.copiar),
            contentDescription = null
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(if (copiado) "¡Copiado!" else "Copiar enlace")
    }
}

@Preview(showBackground = true)
@Composable
fun BotonCopiarPreview() {
    InterfacesTheme {
        BotonCopiar()
    }
}
```

Al pulsar, el botón dice **¡Copiado!** durante dos segundos y vuelve a su texto. (No copia nada de verdad: es para ver el efecto.)

- `rememberCoroutineScope()` te da un ámbito **atado al composable**: las corrutinas que lances en él se cancelan cuando el composable desaparece.
- `ambito.launch { … }` lanza la corrutina y el botón queda libre al instante.
- A diferencia de `LaunchedEffect`, que se lanza solo al aparecer, aquí tú decides cuándo: al pulsar.

Con esto ya puedes cerrar con animación la hoja de la lección de [hojas y diálogos](/cursos/kotlin/interfaces/hojas-y-alertas.html). La hoja recibe un estado, y su función `hide()`, que es `suspend`, la baja deslizándose y espera a que termine:

```kotlin
val estadoDeHoja = rememberModalBottomSheetState()
val ambito = rememberCoroutineScope()

ModalBottomSheet(onDismissRequest = alCerrar, sheetState = estadoDeHoja) {
    // …
    TextButton(onClick = {
        ambito.launch {
            estadoDeHoja.hide()
            alCerrar()
        }
    }) {
        Text("Cancelar")
    }
}
```

## Cargar datos: cargando, listo o error

Ahora lo importante. Casi todas las pantallas que muestran datos de fuera pasan por tres situaciones: **cargando**, **listo** (con los datos) o **error** (con un mensaje). Es la `sealed interface` que viste en [enumeraciones con datos](/cursos/kotlin/objetos/enumeraciones-con-datos.html):

```kotlin title="PantallaDeFrutas.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.tunombre.interfaces.ui.theme.InterfacesTheme
import java.io.IOException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

sealed interface Carga {
    data object Cargando : Carga
    data class Listo(val frutas: List<String>) : Carga
    data class Error(val mensaje: String) : Carga
}

suspend fun descargarFrutas(intento: Int): List<String> {
    delay(2000)
    if (intento == 1) {
        throw IOException("Sin conexión")
    }
    return listOf("🍎 Manzana", "🍌 Plátano", "🍇 Uvas", "🍊 Naranja")
}

class FrutasViewModel : ViewModel() {
    private val _carga = MutableStateFlow<Carga>(Carga.Cargando)
    val carga: StateFlow<Carga> = _carga.asStateFlow()
    private var intentos = 0

    init {
        cargar()
    }

    fun cargar() {
        viewModelScope.launch {
            _carga.value = Carga.Cargando
            intentos++
            _carga.value = try {
                Carga.Listo(descargarFrutas(intentos))
            } catch (e: IOException) {
                Carga.Error("No se pudo conectar. Inténtalo de nuevo.")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PantallaDeFrutas(
    modifier: Modifier = Modifier,
    modelo: FrutasViewModel = viewModel()
) {
    val carga by modelo.carga.collectAsStateWithLifecycle()

    Scaffold(
        modifier = modifier,
        topBar = { TopAppBar(title = { Text("Frutas") }) }
    ) { relleno ->
        Box(
            modifier = Modifier
                .padding(relleno)
                .fillMaxSize(),
            contentAlignment = Alignment.Center
        ) {
            when (val estado = carga) {
                Carga.Cargando -> Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    CircularProgressIndicator()
                    Text("Cargando frutas…")
                }
                is Carga.Listo -> LazyColumn(modifier = Modifier.fillMaxSize()) {
                    items(estado.frutas, key = { it }) { fruta ->
                        ListItem(headlineContent = { Text(fruta) })
                    }
                }
                is Carga.Error -> Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("Sin conexión", style = MaterialTheme.typography.titleLarge)
                    Text(estado.mensaje, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Button(onClick = { modelo.cargar() }) {
                        Text("Reintentar")
                    }
                }
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun PantallaDeFrutasPreview() {
    InterfacesTheme {
        PantallaDeFrutas()
    }
}
```

Ponla en `MainActivity` y ejecútala. Verás una rueda girando dos segundos y después un error: la descarga **falla a propósito la primera vez**, para que veas esa pantalla. Pulsa **Reintentar**: otra vez la rueda y, ahora sí, la lista de frutas. Gira el teléfono: las frutas siguen ahí, sin volver a cargar.

## Pieza a pieza

**`descargarFrutas`** simula una descarga, como las del módulo de concurrencia: espera dos segundos y devuelve las frutas, o lanza una `IOException` (el error típico de entrada y salida, como una conexión que falla) si es el primer intento. En el módulo de datos y red la cambiarás por una descarga real, y nada de la pantalla tendrá que cambiar.

**El `ViewModel`** guarda la carga en un `StateFlow`, como en la lección anterior, y su método `cargar()` pasa por los tres estados: pone `Cargando`, espera la descarga y termina en `Listo` o en `Error`.

**`viewModelScope.launch { … }`** lanza la corrutina en el ámbito del `ViewModel`. Es el que te prometí en el módulo de concurrencia: corre en el hilo principal y **cancela sus corrutinas cuando el `ViewModel` deja de existir**, al cerrar la pantalla de verdad. Al girar el teléfono, en cambio, el `ViewModel` sigue vivo y la carga continúa. Por eso `cargar()` no es `suspend`: la pantalla lo llama desde un botón, y él lanza su propia corrutina.

**`init { cargar() }`** empieza la carga en cuanto se crea el `ViewModel`. Como el `ViewModel` sobrevive a los giros, la carga no se repite cada vez que se recrea la actividad.

**El `catch`** recoge solo `IOException`, el error esperado, y lo convierte en un mensaje para la persona. Así, la `CancellationException` no se atrapa y la cancelación funciona. Nunca le enseñes un error técnico: escribe algo que entienda y que le diga qué puede hacer. Fíjate también en que `try` es una expresión: su resultado se asigna directamente a `_carga.value`.

**La pantalla hace un `when`** sobre el estado, y cada rama describe su contenido: `CircularProgressIndicator` (la rueda), la lista o el error. Como la interfaz es `sealed`, el `when` es exhaustivo y es imposible olvidar un estado. Y cuando el modelo cambia de estado, Compose recompone y cambia de contenido.

**`when (val estado = carga)`** guarda el valor en una variable local antes de comprobarlo. Hace falta porque `carga` es una propiedad delegada (`by`), y Kotlin no puede asegurar que no cambie entre la comprobación `is Carga.Listo` y el uso de `.frutas`. Con la variable local, el *smart cast* funciona.

> [!consejo] Lo que nunca debe hacer un composable
>
> Un composable describe la pantalla y nada más. Nunca empieces una descarga llamando a `ambito.launch { … }` directamente en el cuerpo de un composable: Compose lo ejecuta muchas veces, y cada vez empezaría una descarga nueva. El trabajo va en `LaunchedEffect`, en la lambda de un botón o en el `ViewModel`.

> [!resumen] En resumen
>
> `LaunchedEffect(clave) { … }` lanza una corrutina cuando el composable aparece, la cancela cuando desaparece y la reinicia cuando cambia la clave. En la lambda de un botón, `rememberCoroutineScope()` da un ámbito para lanzar corrutinas con `launch`. Para cargar datos, el `ViewModel` guarda en un `StateFlow` una `sealed interface` con los estados (cargando, listo con los datos, error con un mensaje), y un método que lanza la carga en `viewModelScope`, atrapando solo los errores esperados. La pantalla hace un `when` sobre ese estado y muestra `CircularProgressIndicator`, los datos o el error con un botón para reintentar.

> [!ejercicio] Practica
>
> 1. Crea un composable con un `Switch` "Mostrar cuenta atrás" y, debajo, `if (mostrar) CuentaAtras()`. Apaga el interruptor a mitad de la cuenta y vuelve a encenderlo. ¿Sigue por donde iba o empieza de nuevo? ¿Por qué?
> 2. Haz que `descargarFrutas` falle **siempre** y comprueba que la pantalla de error funciona tantas veces como pulses **Reintentar**.
> 3. Añade un cuarto estado a `Carga`, `data object Vacio`, para cuando la descarga devuelve una lista vacía, y muéstralo con su propio texto. ¿Qué te dice Android Studio antes de que lo añadas al `when`?
> 4. Aplica el cierre con animación a la hoja de `NuevaNota` de la lección de hojas, en los dos botones.

> [!nota] Esta lección en Swift
>
> [Cargar datos sin congelar la pantalla](/cursos/swift/interfaces/cargar-datos.html): lo mismo con `.task`, `Task { … }` y un modelo `@Observable` con un `enum`. En SwiftUI, la carga empieza con el modificador `.task` de la pantalla, y una `Task` lanzada desde un botón no se cancela al cerrar la vista.
