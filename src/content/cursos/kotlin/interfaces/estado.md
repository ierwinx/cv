---
titulo: "El estado: pantallas que cambian"
resumen: "Hacer pantallas que reaccionan con `remember` y `mutableStateOf`: por qué una variable normal no sirve, qué es la recomposición, botones de Material, composables que aparecen con `if`, `AnimatedVisibility` y `rememberSaveable` para que el estado sobreviva al girar el teléfono."
minutos: 17
orden: 5
---

Hasta ahora tus pantallas eran fijas: mostraban siempre lo mismo. Una app de verdad **cambia**: un contador sube al pulsar un botón, un detalle se despliega, una casilla se marca. En esta lección aprenderás la pieza que lo hace posible: el **estado**.

Crea el paquete `estado` para los ejemplos.

## Un contador que no cuenta

Vamos a hacer un contador con un botón. La idea obvia es guardar la cuenta en una variable y sumarle uno al pulsar:

```kotlin title="ContadorQueNoCuenta.kt"
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

@Composable
fun ContadorQueNoCuenta() {
    var cuenta = 0
    Column {
        Text("$cuenta")
        Button(onClick = { cuenta++ }) {
            Text("Sumar")
        }
    }
}
```

- `Button(onClick = { … }) { … }` crea un botón. `onClick` es la **acción**: una lambda que se ejecuta cada vez que alguien lo pulsa. La lambda de detrás de los paréntesis es lo que se ve dentro del botón, aquí un `Text`.

Compila, pero pruébalo en la vista previa con el modo interactivo: pulsas y el número **sigue en 0**. Hay dos problemas:

1. Compose no se entera de que `cuenta` cambió. Es una variable normal: nadie le avisa.
2. Aunque se enterara, no serviría. Para actualizar la pantalla, Compose **vuelve a ejecutar** la función `ContadorQueNoCuenta`, y la primera línea vuelve a poner `cuenta` a 0.

## `remember` y `mutableStateOf`: datos que el composable recuerda

La solución tiene dos piezas:

```kotlin title="Contador.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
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

@Composable
fun Contador(modifier: Modifier = Modifier) {
    var cuenta by remember { mutableIntStateOf(0) }

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            "$cuenta",
            style = MaterialTheme.typography.displayLarge,
            fontWeight = FontWeight.Bold
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { cuenta-- }) {
                Text("Restar")
            }
            Button(onClick = { cuenta++ }) {
                Text("Sumar")
            }
        }
        if (cuenta >= 10) {
            Text("¡Llegaste a diez! 🎉")
        }
        TextButton(
            onClick = { cuenta = 0 },
            enabled = cuenta != 0,
            colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)
        ) {
            Text("Reiniciar")
        }
    }
}

@Preview(showBackground = true)
@Composable
fun ContadorPreview() {
    InterfacesTheme {
        Contador()
    }
}
```

Activa el modo interactivo y pulsa los botones: el número cambia, y al llegar a 10 aparece el mensaje.

- `mutableIntStateOf(0)` crea un **estado**: una caja con un número dentro, a la que Compose vigila. Cuando su valor cambia, Compose se entera. Para números enteros se usa `mutableIntStateOf`; para cualquier otro tipo, `mutableStateOf(…)`.
- `remember { … }` hace que Compose **guarde** esa caja entre una ejecución y la siguiente. La primera vez ejecuta la lambda y crea el estado; las siguientes, devuelve el mismo que ya tenía.
- `by` es una **delegación**: hace que `cuenta` se lea y se escriba como un `Int` normal, aunque por dentro lee y escribe el valor de la caja. Necesita las importaciones `getValue` y `setValue` (si faltan, Android Studio subraya `by` en rojo y te ofrece añadirlas).
- `if (cuenta >= 10) { … }`: el texto solo existe cuando se cumple la condición. Dentro de un composable puedes usar `if`, `when` y bucles como en cualquier función.
- `enabled = cuenta != 0` desactiva el botón cuando no hay nada que reiniciar. Con `colors` lo pintamos del color de error del tema, porque borra algo.

> [!error] `Creating a state object during composition without using remember`
>
> Si escribes `var cuenta by mutableIntStateOf(0)` sin `remember`, Android Studio lo marca en rojo con este aviso. El estado se crearía de nuevo, a 0, en cada ejecución. Estado y `remember` van siempre juntos.

## Lo que pasa al pulsar

Esta es la idea más importante del módulo, así que despacio:

1. Pulsas **Sumar**. La acción cambia `cuenta` de 0 a 1.
2. Compose se da cuenta de que un estado que lee `Contador` ha cambiado y **vuelve a ejecutar** la función. Eso se llama **recomposición**.
3. Esta vez, `remember` devuelve el estado que ya existía (con un 1), y la función emite `Text("1")`. Compose lo compara con lo que había y actualiza **solo** el texto.

Fíjate en lo que **no** hiciste: nunca escribiste "cambia el texto". Solo cambiaste el dato, y la pantalla lo siguió. La pantalla es una **función del estado**:

```texto
pantalla = Contador(estado)
```

Por eso un composable debe ser rápido y no hacer nada más que describir: Compose lo ejecuta muchas veces.

## Tipos de botón

| Composable | Aspecto | Para |
| --- | --- | --- |
| `Button` | Relleno del color principal | La acción principal de la pantalla |
| `FilledTonalButton` | Relleno suave | Acciones importantes, pero no la principal |
| `OutlinedButton` | Solo con borde | Acciones secundarias |
| `TextButton` | Solo el texto en color | Acciones discretas |

El contenido de un botón es una lambda, así que puede llevar lo que quieras. Por ejemplo, un icono y un texto en una fila (dentro de un botón, el contenido ya va en fila):

```kotlin
Button(onClick = { cuenta++ }) {
    Icon(painterResource(R.drawable.mas), contentDescription = null)
    Text("Sumar")
}
```

## Que sobreviva al girar el teléfono

Prueba el contador en el emulador: súmale hasta 5 y **gira el teléfono**. ¡Vuelve a 0!

Al girar, Android **vuelve a crear la actividad** desde cero, para adaptarla a la nueva forma de la pantalla. Todo lo que recordaba `remember` se pierde con ella. La solución es cambiar una palabra:

```kotlin
var cuenta by rememberSaveable { mutableIntStateOf(0) }
```

`rememberSaveable` (en `androidx.compose.runtime.saveable`) hace lo mismo que `remember`, y además **guarda** el valor cuando se recrea la actividad y lo recupera después. Funciona con los tipos básicos (números, textos, `Boolean`…). Úsalo para el estado que la persona no debería perder: lo que escribió, lo que eligió, cuánto llevaba contado. Cámbialo en tu `Contador` y vuelve a probar.

## Mostrar y ocultar, con animación

Un estado de tipo `Boolean` sirve para mostrar u ocultar partes de la pantalla:

```kotlin title="DetalleDePedido.kt"
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun DetalleDePedido(modifier: Modifier = Modifier) {
    var mostrarDetalle by rememberSaveable { mutableStateOf(false) }

    Column(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text("Pedido #1024", style = MaterialTheme.typography.titleMedium)
        TextButton(onClick = { mostrarDetalle = !mostrarDetalle }) {
            Text(if (mostrarDetalle) "Ocultar detalle" else "Ver detalle")
        }
        AnimatedVisibility(visible = mostrarDetalle) {
            Text(
                "2 cafés de olla\n1 pan de muerto\nTotal: 95 pesos",
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Preview(showBackground = true)
@Composable
fun DetalleDePedidoPreview() {
    InterfacesTheme {
        DetalleDePedido()
    }
}
```

- `mostrarDetalle = !mostrarDetalle` cambia un `Boolean` a su contrario.
- El texto del botón depende del estado: con `if` como expresión, dice "Ocultar" o "Ver" según toque.
- `AnimatedVisibility(visible = …)` muestra su contenido cuando `visible` es `true` y lo oculta cuando es `false`, **con animación**: aparece y desaparece deslizándose, en lugar de golpe. Un `if` normal haría lo mismo, sin animar.
- `\n` dentro de un texto es un salto de línea.

> [!resumen] En resumen
>
> `var x by remember { mutableStateOf(…) }` es un dato que el composable recuerda y que puede cambiar (`mutableIntStateOf` para enteros). Cuando cambia, Compose vuelve a ejecutar la función, la **recomposición**, y actualiza solo lo que cambió: la pantalla es una función del estado. Con `rememberSaveable`, el estado sobrevive también al girar el teléfono. `Button(onClick = { … }) { … }` ejecuta su lambda al pulsarlo; hay variantes (`FilledTonalButton`, `OutlinedButton`, `TextButton`) y se desactiva con `enabled`. Dentro de un composable puedes usar `if` para mostrar piezas según el estado, y `AnimatedVisibility` anima su aparición.

> [!ejercicio] Practica
>
> 1. Haz que el contador no baje de cero: desactiva "Restar" cuando la cuenta sea 0.
> 2. Añade un botón "+10" con un icono dentro.
> 3. Haz que el número se pinte de rojo cuando sea negativo y de verde cuando sea positivo. Pista: `color = if (cuenta < 0) Color.Red else Color(0xFF2E7D32)`.
> 4. Crea un composable `Interruptor` con un estado de tipo `Boolean` y un botón que muestre una bombilla encendida o apagada (añade los iconos `lightbulb` y `lightbulb outline` con Vector Asset).

> [!nota] Esta lección en Swift
>
> [El estado: pantallas que cambian](/cursos/swift/interfaces/estado.html): lo mismo con `@State`. En SwiftUI el contador roto ni siquiera compila, porque una vista es un `struct`, y el estado sobrevive solo al girar el aparato.
