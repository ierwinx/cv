---
titulo: "Casillas, opciones y menús"
resumen: "Elegir varias cosas con `Checkbox` (y una que las marca todas con `TriStateCheckbox`), una de varias con `RadioButton` o con un menú desplegable (`ExposedDropdownMenuBox`), contar con dos botones y agrupar acciones en un `DropdownMenu`. Con filas que se pulsan enteras gracias a `toggleable` y `selectable`."
minutos: 18
orden: 2
---

En el formulario del café elegías **una** opción con botones segmentados y decías **sí o no** con un interruptor. Pero muchas veces hace falta otra cosa: marcar **varias** opciones de una lista, elegir **una de muchas** sin que ocupen toda la pantalla, sumar de uno en uno o guardar acciones en un menú. En esta lección harás el pedido de una pizza con todo eso. Crea el paquete `casillas`.

Necesitas tres iconos nuevos con **Vector Asset**: `add` (`mas`), `remove` (`menos`) y `more vert` (`mas_opciones`).

## La pizza

```kotlin title="PedidoDePizza.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.selection.triStateToggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuAnchorType
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedIconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TriStateCheckbox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.state.ToggleableState
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.masinterfaces.R
import com.tunombre.masinterfaces.ui.theme.MasInterfacesTheme

enum class TamanoDePizza(val texto: String, val precio: Int) {
    INDIVIDUAL("Individual", 90), MEDIANA("Mediana", 150), FAMILIAR("Familiar", 220)
}

enum class Masa(val texto: String) {
    DELGADA("Delgada"), TRADICIONAL("Tradicional"), RELLENA("Orilla rellena")
}

val EXTRAS = listOf("Champiñones", "Aceitunas", "Pimiento")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PedidoDePizza() {
    var tamano by rememberSaveable { mutableStateOf(TamanoDePizza.MEDIANA) }
    var masa by rememberSaveable { mutableStateOf(Masa.TRADICIONAL) }
    var extras by rememberSaveable { mutableStateOf(setOf("Pimiento")) }
    var cantidad by rememberSaveable { mutableIntStateOf(1) }
    var menuAbierto by remember { mutableStateOf(false) }

    val total = (tamano.precio + extras.size * 15) * cantidad

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Tu pizza") },
                actions = {
                    IconButton(onClick = { menuAbierto = true }) {
                        Icon(painterResource(R.drawable.mas_opciones), contentDescription = "Más opciones")
                    }
                    DropdownMenu(expanded = menuAbierto, onDismissRequest = { menuAbierto = false }) {
                        DropdownMenuItem(
                            text = { Text("Lo de siempre") },
                            onClick = {
                                tamano = TamanoDePizza.FAMILIAR
                                masa = Masa.DELGADA
                                menuAbierto = false
                            }
                        )
                        HorizontalDivider()
                        DropdownMenuItem(
                            text = { Text("Empezar de nuevo", color = MaterialTheme.colorScheme.error) },
                            onClick = {
                                tamano = TamanoDePizza.MEDIANA
                                masa = Masa.TRADICIONAL
                                extras = emptySet()
                                cantidad = 1
                                menuAbierto = false
                            }
                        )
                    }
                }
            )
        }
    ) { relleno ->
        Column(
            modifier = Modifier
                .padding(relleno)
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            SelectorDeTamano(tamano = tamano, alElegir = { tamano = it })

            Text("Masa", style = MaterialTheme.typography.titleMedium)
            Column(Modifier.selectableGroup()) {
                Masa.entries.forEach { opcion ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .selectable(
                                selected = masa == opcion,
                                onClick = { masa = opcion },
                                role = Role.RadioButton
                            )
                            .padding(vertical = 4.dp)
                    ) {
                        RadioButton(selected = masa == opcion, onClick = null)
                        Text(opcion.texto, modifier = Modifier.padding(start = 12.dp))
                    }
                }
            }

            Text("Ingredientes extra ($15 c/u)", style = MaterialTheme.typography.titleMedium)
            Column {
                val todos = when (extras.size) {
                    EXTRAS.size -> ToggleableState.On
                    0 -> ToggleableState.Off
                    else -> ToggleableState.Indeterminate
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .fillMaxWidth()
                        .triStateToggleable(
                            state = todos,
                            onClick = { extras = if (todos == ToggleableState.On) emptySet() else EXTRAS.toSet() },
                            role = Role.Checkbox
                        )
                ) {
                    TriStateCheckbox(state = todos, onClick = null)
                    Text("Todos", modifier = Modifier.padding(start = 12.dp))
                }
                EXTRAS.forEach { extra ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .toggleable(
                                value = extra in extras,
                                onValueChange = { marcado -> extras = if (marcado) extras + extra else extras - extra },
                                role = Role.Checkbox
                            )
                            .padding(start = 24.dp)
                    ) {
                        Checkbox(checked = extra in extras, onCheckedChange = null)
                        Text(extra, modifier = Modifier.padding(start = 12.dp))
                    }
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Pizzas: $cantidad", modifier = Modifier.weight(1f))
                OutlinedIconButton(onClick = { cantidad-- }, enabled = cantidad > 1) {
                    Icon(painterResource(R.drawable.menos), contentDescription = "Una menos")
                }
                OutlinedIconButton(onClick = { cantidad++ }, enabled = cantidad < 10) {
                    Icon(painterResource(R.drawable.mas), contentDescription = "Una más")
                }
            }

            Button(onClick = { /* Aquí enviarías el pedido. */ }, modifier = Modifier.fillMaxWidth()) {
                Text("Pedir por $$total")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SelectorDeTamano(tamano: TamanoDePizza, alElegir: (TamanoDePizza) -> Unit) {
    var abierto by remember { mutableStateOf(false) }

    ExposedDropdownMenuBox(expanded = abierto, onExpandedChange = { abierto = it }) {
        OutlinedTextField(
            value = "${tamano.texto} ($${tamano.precio})",
            onValueChange = {},
            readOnly = true,
            label = { Text("Tamaño") },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = abierto) },
            modifier = Modifier
                .fillMaxWidth()
                .menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable)
        )
        ExposedDropdownMenu(expanded = abierto, onDismissRequest = { abierto = false }) {
            TamanoDePizza.entries.forEach { opcion ->
                DropdownMenuItem(
                    text = { Text("${opcion.texto} ($${opcion.precio})") },
                    onClick = {
                        alElegir(opcion)
                        abierto = false
                    }
                )
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun PedidoDePizzaPreview() {
    MasInterfacesTheme {
        PedidoDePizza()
    }
}
```

Pruébalo en la vista previa interactiva o en el emulador. Ahora, pieza a pieza.

## Varias opciones: `Checkbox`

```kotlin
Checkbox(checked = extra in extras, onCheckedChange = { … })
```

Una casilla de verificación, con el patrón de valor y aviso de siempre: `checked` es lo que muestra y `onCheckedChange` te avisa del valor nuevo.

Los extras elegidos se guardan en un **conjunto** (`Set<String>`): un extra está marcado si está dentro (`extra in extras`). Para marcarlo, `extras + extra` crea un conjunto nuevo con él; para desmarcarlo, `extras - extra`. Como en el `ViewModel`, el estado se **sustituye** por un valor nuevo en lugar de cambiarlo por dentro, y Compose se entera del cambio.

## Filas que se pulsan enteras: `toggleable`

Una casilla sola es pequeña y difícil de acertar con el dedo. Lo correcto es que **toda la fila** responda, también el texto. Para eso:

```kotlin
Row(
    modifier = Modifier.toggleable(
        value = extra in extras,
        onValueChange = { marcado -> … },
        role = Role.Checkbox
    )
) {
    Checkbox(checked = extra in extras, onCheckedChange = null)
    Text(extra)
}
```

- **`Modifier.toggleable`** convierte la fila en algo que se enciende y se apaga al tocarla. Recibe el valor, el aviso y su **papel** (`role`): le dice a TalkBack, el lector de pantalla de Android, que la fila entera es una casilla.
- La `Checkbox` lleva **`onCheckedChange = null`**: ya no reacciona sola, solo dibuja. Si no, habría dos cosas pulsables, una dentro de otra.

## Marcar todas: `TriStateCheckbox`

Una casilla que **resume** a las demás tiene tres estados, no dos. `ToggleableState` los nombra:

- `On`: todos los extras están marcados.
- `Off`: ninguno.
- `Indeterminate`: hay de todo. La casilla muestra un guion.

El estado `todos` se **calcula** con un `when` sobre cuántos extras hay. Al tocarla, si estaba en `On`, los quita todos (`emptySet()`); si no, los pone todos (`EXTRAS.toSet()`). Como fila, usa `triStateToggleable`, la versión de tres estados de `toggleable`.

## Una de varias: `RadioButton`

```kotlin
Column(Modifier.selectableGroup()) {
    Masa.entries.forEach { opcion ->
        Row(
            modifier = Modifier.selectable(
                selected = masa == opcion,
                onClick = { masa = opcion },
                role = Role.RadioButton
            )
        ) {
            RadioButton(selected = masa == opcion, onClick = null)
            Text(opcion.texto)
        }
    }
}
```

Los **botones de opción** (*radio buttons*) dejan elegir **una** opción de varias, todas a la vista. Funcionan como los botones segmentados: cada uno está seleccionado si su opción es la del estado.

- La fila entera se pulsa con **`Modifier.selectable`**, la versión de `toggleable` para elegir una de varias.
- **`Modifier.selectableGroup()`** en la columna le dice a TalkBack que esas filas forman un grupo, y anuncia "1 de 3", "2 de 3"…

## Una de muchas: el menú desplegable

Cuando hay muchas opciones o poco espacio, mejor un **menú desplegable**: un campo que muestra el valor elegido y, al tocarlo, despliega las opciones. En Material se llama *exposed dropdown menu*:

```kotlin
ExposedDropdownMenuBox(expanded = abierto, onExpandedChange = { abierto = it }) {
    OutlinedTextField(
        value = …, onValueChange = {}, readOnly = true,
        modifier = Modifier.menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable)
    )
    ExposedDropdownMenu(expanded = abierto, onDismissRequest = { abierto = false }) {
        DropdownMenuItem(text = { … }, onClick = { … })
    }
}
```

- **`ExposedDropdownMenuBox`** une un campo con su menú. Al tocar el campo, te avisa con `onExpandedChange` para que abras o cierres el menú.
- El campo es de **solo lectura** (`readOnly = true`): muestra la opción, no se escribe en él. Aquí usa la versión de `OutlinedTextField` con `value` y `onValueChange`, la de antes de `TextFieldState`, porque solo muestra un texto que viene del estado: no hay nada que escribir.
- **`menuAnchor`** marca el campo como el **ancla** del menú: el menú se abre pegado a él. `PrimaryNotEditable` dice que el campo no se puede editar.
- `ExposedDropdownMenuDefaults.TrailingIcon` es la flecha que gira al abrir.
- Cada **`DropdownMenuItem`** es una opción. Al elegirla, cambias el estado **y** cierras el menú.

El selector está en su propio composable, `SelectorDeTamano`, con el estado `abierto` dentro: a la pantalla de la pizza no le interesa si el menú está abierto o cerrado, solo qué tamaño se eligió.

## Contar: dos botones

Compose **no tiene** un control para sumar y restar de uno en uno (en iOS se llama `Stepper`). Se hace con dos `OutlinedIconButton`, como en el reto del café del módulo anterior. Con `enabled`, el **−** se desactiva en 1 y el **+** en 10, para no salir del rango.

## Acciones en un menú: `DropdownMenu`

```kotlin
IconButton(onClick = { menuAbierto = true }) { … }
DropdownMenu(expanded = menuAbierto, onDismissRequest = { menuAbierto = false }) {
    DropdownMenuItem(text = { Text("Lo de siempre") }, onClick = { … })
    HorizontalDivider()
    DropdownMenuItem(…)
}
```

El botón de los **tres puntos** de la barra abre un menú con acciones. Es el mismo `DropdownMenu` que usa el desplegable, pero suelto:

- Se abre debajo del composable que tenga justo antes en su contenedor, aquí el `IconButton`.
- `onDismissRequest` se ejecuta si la persona toca fuera: hay que cerrarlo.
- **`HorizontalDivider()`** dibuja una línea para separar grupos de acciones.
- Para una acción que borra o deshace algo, pinta su texto con el color de error.

> [!resumen] En resumen
>
> `Checkbox` marca varias opciones; `TriStateCheckbox`, con `ToggleableState` (`On`, `Off`, `Indeterminate`), las resume. `RadioButton` elige una de varias, dentro de un `Modifier.selectableGroup()`. Para que toda la fila se pulse, `Modifier.toggleable`, `triStateToggleable` o `selectable` con su `role`, y el control con su aviso en `null`. `ExposedDropdownMenuBox` con un campo de solo lectura (`menuAnchor`) y `ExposedDropdownMenu` despliega las opciones. `DropdownMenu` con `DropdownMenuItem` y `HorizontalDivider` agrupa acciones detrás de un botón. No hay control de sumar y restar: se hace con dos botones.

> [!ejercicio] Practica
>
> 1. Añade un cuarto extra, "Jalapeño". ¿Cuántas líneas tienes que cambiar?
> 2. Cambia los botones de opción de la masa por botones segmentados, como los del café. ¿Cuál te gusta más para tres opciones?
> 3. Haz que los botones de cantidad salten de 2 en 2, del 2 al 20, como si vendieras pizzas por parejas.
> 4. Quita `onCheckedChange = null` de una `Checkbox` y pon `onCheckedChange = {}`. Toca justo la casilla. ¿Qué pasa? ¿Por qué?
> 5. Haz que **Lo de siempre** también marque los champiñones.

> [!nota] Esta lección en Swift
>
> [Casillas, opciones y menús](/cursos/swift/interfaces-a-fondo/casillas-y-menus.html): la misma pizza con `Toggle`, `Toggle(sources:)`, `Picker` con sus estilos, `Stepper` y `Menu`. El iPhone no tiene casillas ni botones de opción: usa interruptores y filas con una marca ✓, y en el Mac los dibuja como casillas solo.
