---
titulo: "Campos de texto y controles"
resumen: "Recoger lo que escribe y elige la persona: `OutlinedTextField` con `rememberTextFieldState` para escribir, botones segmentados para elegir una opción, `Switch` para sí o no y `Slider` para un número. El patrón de Compose: el control te da el valor nuevo y tú actualizas el estado."
minutos: 17
orden: 6
---

Con botones y estado la pantalla ya reacciona. Pero una app también necesita **preguntar**: tu nombre, qué tamaño quieres, si lo quieres con leche. Para eso están los **controles**. En esta lección harás un formulario para pedir un café con los cuatro más usados. Crea el paquete `campos`.

## El formulario completo

```kotlin title="PedidoDeCafe.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

enum class TamanoDeCafe(val texto: String) {
    CHICO("Chico"), MEDIANO("Mediano"), GRANDE("Grande")
}

@Composable
fun PedidoDeCafe(modifier: Modifier = Modifier) {
    val nombre = rememberTextFieldState()
    var tamano by rememberSaveable { mutableStateOf(TamanoDeCafe.MEDIANO) }
    var conLeche by rememberSaveable { mutableStateOf(true) }
    var azucar by rememberSaveable { mutableFloatStateOf(1f) }
    var confirmacion by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp)
    ) {
        OutlinedTextField(
            state = nombre,
            label = { Text("Tu nombre") },
            lineLimits = TextFieldLineLimits.SingleLine,
            modifier = Modifier.fillMaxWidth()
        )

        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
            TamanoDeCafe.entries.forEachIndexed { indice, opcion ->
                SegmentedButton(
                    selected = tamano == opcion,
                    onClick = { tamano = opcion },
                    shape = SegmentedButtonDefaults.itemShape(indice, TamanoDeCafe.entries.size)
                ) {
                    Text(opcion.texto)
                }
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Con leche", modifier = Modifier.weight(1f))
            Switch(checked = conLeche, onCheckedChange = { conLeche = it })
        }

        Column {
            Text("Cucharadas de azúcar: ${azucar.toInt()}")
            Slider(
                value = azucar,
                onValueChange = { azucar = it },
                valueRange = 0f..3f,
                steps = 2
            )
        }

        Button(
            onClick = {
                confirmacion = "☕ ${tamano.texto}, ${if (conLeche) "con" else "sin"} leche, para ${nombre.text}"
            },
            enabled = nombre.text.isNotEmpty()
        ) {
            Text("Pedir")
        }

        Text(confirmacion)
    }
}

@Preview(showBackground = true)
@Composable
fun PedidoDeCafePreview() {
    InterfacesTheme {
        PedidoDeCafe()
    }
}
```

Pruébalo en la vista previa interactiva o en el emulador: escribe tu nombre, cambia el tamaño, apaga la leche, mueve el azúcar y pulsa **Pedir**. Ahora, pieza a pieza.

## El patrón de Compose: valor y aviso

Fíjate en el interruptor:

```kotlin
Switch(checked = conLeche, onCheckedChange = { conLeche = it })
```

Recibe dos cosas: el **valor** que debe mostrar (`checked`) y una lambda que lo **avisa** cuando la persona lo toca (`onCheckedChange`), con el valor nuevo en `it`. El `Switch` no guarda nada: muestra lo que le das y te cuenta lo que pasó. Eres tú quien actualiza el estado, y al cambiar el estado, Compose vuelve a dibujar el `Switch` con el valor nuevo.

Haz la prueba: cambia la lambda por `onCheckedChange = { }`. El interruptor **no se mueve**, por mucho que lo toques. Nadie actualizó el estado.

A esto se le llama **flujo de datos en un sentido**: el estado baja hacia el control y los eventos suben hacia el estado. El dato vive en un solo sitio y nada puede cambiarlo a escondidas. Lo verás en todos los controles de Compose: `selected` y `onClick`, `value` y `onValueChange`…

## Escribir: `OutlinedTextField`

```kotlin
val nombre = rememberTextFieldState()

OutlinedTextField(
    state = nombre,
    label = { Text("Tu nombre") },
    lineLimits = TextFieldLineLimits.SingleLine
)
```

Los campos de texto son la excepción: escribir tiene muchos detalles (dónde está el cursor, qué letras están seleccionadas, el autocorrector), así que Compose los guarda en un objeto especial, un **`TextFieldState`**.

- `rememberTextFieldState()` crea ese estado y lo recuerda, también al girar el teléfono. Va con `val`, no con `var ... by`: el objeto es siempre el mismo y lo que cambia es el texto de dentro.
- El texto se lee con `nombre.text`. Para vaciar el campo, `nombre.clearText()`.
- `label` es el texto que aparece dentro del campo vacío y sube al borde cuando escribes. Es una lambda porque puede ser cualquier composable.
- `TextFieldLineLimits.SingleLine` lo deja en una sola línea: <kbd>Intro</kbd> no añade saltos.
- Existe también `TextField`, con fondo relleno en lugar de borde.

> [!nota] `value` y `onValueChange` en los campos de texto
>
> En código anterior verás campos con `value = nombre, onValueChange = { nombre = it }`, como el `Switch`. Funcionan, pero Google recomienda ahora la versión con `TextFieldState`, que evita errores sutiles al escribir rápido. Es la que usarás en el curso.

## Elegir una opción: botones segmentados

```kotlin
SingleChoiceSegmentedButtonRow {
    TamanoDeCafe.entries.forEachIndexed { indice, opcion ->
        SegmentedButton(
            selected = tamano == opcion,
            onClick = { tamano = opcion },
            shape = SegmentedButtonDefaults.itemShape(indice, TamanoDeCafe.entries.size)
        ) {
            Text(opcion.texto)
        }
    }
}
```

- `SingleChoiceSegmentedButtonRow` es una fila de botones pegados de la que solo se puede elegir **uno**. Ideal para pocas opciones.
- Las opciones salen de un `enum class`: `entries` las da todas (lección de [enumeraciones](/cursos/kotlin/objetos/enumeraciones.html)), y `forEachIndexed` las recorre con su posición. Sí, puedes usar bucles dentro de un composable: cada vuelta emite un botón.
- Cada `SegmentedButton` está seleccionado si su opción es la del estado, y al pulsarlo cambia el estado. El valor y el aviso, otra vez.
- `itemShape(indice, total)` da la forma correcta a cada botón: el primero redondeado a la izquierda, el último a la derecha.

## Sí o no: `Switch`

Un interruptor no lleva texto propio, así que se pone en una `Row` junto a un `Text`. Con `Modifier.weight(1f)`, el texto ocupa el espacio libre y empuja el interruptor al borde derecho.

## Un número: `Slider`

```kotlin
Slider(
    value = azucar,
    onValueChange = { azucar = it },
    valueRange = 0f..3f,
    steps = 2
)
```

- Un deslizador que trabaja con un número **decimal** de tipo `Float`, por eso el estado es `mutableFloatStateOf(1f)`.
- `valueRange = 0f..3f` es el rango, como los de los bucles.
- `steps = 2` son las paradas **intermedias** entre los extremos: con dos (1 y 2), más los extremos, el valor solo puede ser 0, 1, 2 o 3. Sin `steps`, se mueve de forma continua.
- Para mostrarlo sin decimales, `azucar.toInt()`.

> [!nota] ¿Y para elegir una fecha?
>
> Material tiene más controles que siguen el mismo patrón: `Checkbox` (casilla), `RadioButton` (una opción de varias), `DatePicker` y `TimePicker` (fechas y horas). Si sabes usar uno, sabes usarlos todos.

> [!resumen] En resumen
>
> Los controles de Compose reciben el valor que deben mostrar y una lambda que te avisa del valor nuevo: tú actualizas el estado, y el control se vuelve a dibujar. Es el flujo de datos en un sentido. `OutlinedTextField(state = …)` con `rememberTextFieldState()` para escribir (el texto, en `.text`); `SingleChoiceSegmentedButtonRow` con `SegmentedButton` para elegir una opción; `Switch(checked, onCheckedChange)` para sí o no; `Slider(value, onValueChange, valueRange, steps)` para un número.

> [!ejercicio] Practica
>
> 1. Añade un `Switch` "Para llevar" y que aparezca en la confirmación.
> 2. Añade un cuarto tamaño, "Extragrande", al `enum class`. ¿Tienes que tocar algo de los botones segmentados?
> 3. Cambia `onClick = { tamano = opcion }` por `onClick = { }`. ¿Qué pasa al tocar otro tamaño? ¿Por qué?
> 4. Después de pedir, deja el campo del nombre vacío con `nombre.clearText()`. ¿Qué pasa con el botón?
> 5. Añade una fila "Cafés: 1" con dos botones, **−** y **+**, para elegir de 1 a 10 cafés, y úsala en la confirmación.

> [!nota] Esta lección en Swift
>
> [Campos de texto y controles](/cursos/swift/interfaces/campos-y-controles.html): el mismo formulario con `TextField`, `Picker`, `Toggle` y `Slider`. En SwiftUI, los controles reciben un *binding* (`$nombre`) y cambian el estado ellos mismos.
