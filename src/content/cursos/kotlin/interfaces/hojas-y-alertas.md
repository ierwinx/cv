---
titulo: "Hojas y diálogos"
resumen: "Abrir una hoja que sube desde abajo con `ModalBottomSheet`, cerrarla y devolver datos con lambdas, pedir confirmación con `AlertDialog` y añadir el botón flotante de Android con `FloatingActionButton`."
minutos: 17
orden: 10
---

No todo se abre con navegación en pila. Para **escribir algo nuevo** (un correo, un evento, una nota) las apps abren una **hoja** (*bottom sheet*): un panel que sube desde abajo, tapa parte de la pantalla y se cierra al terminar. Y para **confirmar algo serio**, como borrar, muestran un **diálogo**: un cuadro pequeño con una pregunta y unos botones.

En esta lección harás una app de notas rápidas: una lista, una hoja para escribir notas nuevas y un diálogo antes de borrarlas todas. Crea el paquete `hojas`. Usarás los iconos `basura` de la lección de listas y uno nuevo: `add`, con el nombre `mas`.

## La app de notas

```kotlin title="NotasRapidas.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme
import java.util.UUID

data class Nota(val texto: String, val id: String = UUID.randomUUID().toString())

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NotasRapidas(modifier: Modifier = Modifier) {
    val notas = remember { mutableStateListOf(Nota("Llamar al dentista"), Nota("Comprar pilas")) }
    var mostrarNuevaNota by rememberSaveable { mutableStateOf(false) }
    var confirmarBorrado by rememberSaveable { mutableStateOf(false) }

    Scaffold(
        modifier = modifier,
        topBar = {
            TopAppBar(
                title = { Text("Notas") },
                actions = {
                    IconButton(onClick = { confirmarBorrado = true }, enabled = notas.isNotEmpty()) {
                        Icon(painterResource(R.drawable.basura), contentDescription = "Borrar todo")
                    }
                }
            )
        },
        floatingActionButton = {
            FloatingActionButton(onClick = { mostrarNuevaNota = true }) {
                Icon(painterResource(R.drawable.mas), contentDescription = "Nueva nota")
            }
        }
    ) { relleno ->
        LazyColumn(contentPadding = relleno) {
            items(notas, key = { it.id }) { nota ->
                ListItem(headlineContent = { Text(nota.texto) })
            }
        }
    }

    if (mostrarNuevaNota) {
        NuevaNota(
            alGuardar = { texto -> notas.add(Nota(texto)) },
            alCerrar = { mostrarNuevaNota = false }
        )
    }

    if (confirmarBorrado) {
        AlertDialog(
            onDismissRequest = { confirmarBorrado = false },
            title = { Text("¿Borrar todas las notas?") },
            text = { Text("No se puede deshacer.") },
            confirmButton = {
                TextButton(onClick = {
                    notas.clear()
                    confirmarBorrado = false
                }) {
                    Text("Borrar", color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { confirmarBorrado = false }) {
                    Text("Cancelar")
                }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NuevaNota(alGuardar: (String) -> Unit, alCerrar: () -> Unit) {
    val texto = rememberTextFieldState()

    ModalBottomSheet(onDismissRequest = alCerrar) {
        Column(
            modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text("Nueva nota", style = MaterialTheme.typography.titleLarge)
            OutlinedTextField(
                state = texto,
                label = { Text("Escribe tu nota") },
                modifier = Modifier.fillMaxWidth()
            )
            Row(
                modifier = Modifier.align(Alignment.End),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                TextButton(onClick = alCerrar) {
                    Text("Cancelar")
                }
                Button(
                    onClick = {
                        alGuardar(texto.text.toString())
                        alCerrar()
                    },
                    enabled = texto.text.isNotEmpty()
                ) {
                    Text("Guardar")
                }
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun NotasRapidasPreview() {
    InterfacesTheme {
        NotasRapidas()
    }
}
```

Ponla en `MainActivity`, como el libro de recetas, sin el `Scaffold` de la plantilla, porque trae el suyo. Ejecútala y pulsa el botón **+** de la esquina: sube una hoja desde abajo. Escribe una nota y pulsa **Guardar**. Luego pulsa la papelera.

## El botón flotante

```kotlin
floatingActionButton = {
    FloatingActionButton(onClick = { mostrarNuevaNota = true }) {
        Icon(painterResource(R.drawable.mas), contentDescription = "Nueva nota")
    }
}
```

El **botón de acción flotante** (*floating action button*, o FAB) es la seña de identidad de las apps de Android: un botón grande, abajo a la derecha, para la acción **principal** de la pantalla, casi siempre crear algo nuevo. El `Scaffold` tiene un sitio reservado para él y lo coloca solo. Usa uno como mucho por pantalla.

## La hoja: `ModalBottomSheet`

```kotlin
var mostrarNuevaNota by rememberSaveable { mutableStateOf(false) }

if (mostrarNuevaNota) {
    NuevaNota(…)
}
```

Una hoja se controla con un **`Boolean`**, como el detalle que mostrabas y ocultabas en la lección de estado. Si el estado es `true`, se emite la hoja y aparece; si es `false`, no se emite, y no está. Nunca escribes "abre la hoja": cambias un dato, y la pantalla lo sigue. Es la misma idea de siempre.

Dentro de `NuevaNota`, **`ModalBottomSheet(onDismissRequest = alCerrar) { … }`** es la hoja:

- Su contenido es una lambda: aquí, una columna con un título, un campo y dos botones. Sube hasta la altura que necesita su contenido, y se puede arrastrar.
- `onDismissRequest` se llama cuando la persona intenta cerrarla **por su cuenta**: arrastrándola hacia abajo, tocando fuera o con el gesto de atrás. La hoja no se cierra sola: te avisa, y tú pones el `Boolean` a `false`.
- Como `TopAppBar`, es **experimental**: pide `@OptIn(ExperimentalMaterial3Api::class)`.

> [!nota] Una hoja que se va de golpe
>
> Al pulsar **Guardar** o **Cancelar**, la hoja desaparece sin animación, porque simplemente deja de emitirse. Para que baje deslizándose, `ModalBottomSheet` acepta un estado (`rememberModalBottomSheetState()`) con una función `hide()` que espera a que termine la animación. Como `hide()` es `suspend`, hay que llamarla desde una corrutina, algo que verás en la lección de cargar datos. Para empezar, cerrarla directamente está bien.

## Cerrar y devolver datos: lambdas

`NuevaNota` no sabe nada de la lista de notas ni del `Boolean` que la muestra. Recibe dos lambdas:

- `alGuardar: (String) -> Unit`: la llama con el texto escrito. Quien abre la hoja decide qué hacer con él: aquí, añadirlo a la lista.
- `alCerrar: () -> Unit`: la llama para pedir que la cierren. Quien la abre pone el `Boolean` a `false`.

Es la elevación del estado de la lección de composables reutilizables. Así, podrías usar `NuevaNota` en otra app sin cambiarle nada.

`texto.text` es de tipo `CharSequence` (una secuencia de letras); `toString()` lo convierte en un `String` normal para guardarlo.

## El diálogo: `AlertDialog`

```kotlin
if (confirmarBorrado) {
    AlertDialog(
        onDismissRequest = { confirmarBorrado = false },
        title = { Text("¿Borrar todas las notas?") },
        text = { Text("No se puede deshacer.") },
        confirmButton = { … },
        dismissButton = { … }
    )
}
```

Se controla igual que la hoja, con un `Boolean`. Recibe:

- `title` y `text`: la pregunta y una explicación opcional. Son lambdas, así que pueden ser cualquier composable.
- `confirmButton`: el botón que **hace** la acción. Aquí, pintado del color de error, porque borra.
- `dismissButton`: el botón que se echa atrás.
- `onDismissRequest`: como en la hoja, se llama si la persona toca fuera del diálogo o usa el gesto de atrás.

Los botones **no** cierran el diálogo solos: cada uno, además de su acción, pone `confirmarBorrado = false`.

> [!consejo] ¿Hoja o diálogo?
>
> Usa un **diálogo** para una pregunta corta con dos respuestas, sobre todo antes de algo que no se puede deshacer. Usa una **hoja** cuando hay que escribir o elegir varias cosas. Y no abuses de los diálogos: si cada acción pide confirmación, la gente acaba pulsando "Aceptar" sin leer.

> [!resumen] En resumen
>
> Las hojas y los diálogos se muestran con un `Boolean` y un `if`: aparecen cuando el estado es `true`. `ModalBottomSheet(onDismissRequest) { … }` es una hoja que sube desde abajo; `AlertDialog` pide confirmación con `title`, `text`, `confirmButton` y `dismissButton`. Ninguno se cierra solo: avisan con `onDismissRequest`, y tus botones cambian el estado. Una hoja devuelve datos con lambdas, como cualquier pieza sin estado. `FloatingActionButton`, en el sitio `floatingActionButton` del `Scaffold`, es el botón de la acción principal.

> [!ejercicio] Practica
>
> 1. Añade a `NuevaNota` un `Switch` "Importante", y haz que las notas importantes se muestren con una ⭐ delante. Pista: `Nota` necesitará una propiedad más, y `alGuardar`, otro parámetro.
> 2. Haz que tocar fuera del diálogo **no** lo cierre: deja `onDismissRequest` vacío. ¿Te parece buena idea? ¿Por qué?
> 3. Haz que al tocar una nota de la lista se abra un `AlertDialog` que muestre su texto completo con un solo botón, "Cerrar". Pista: guarda la nota tocada en un estado `Nota?`: `null` es que no hay diálogo.
> 4. Añade a cada fila el deslizar para borrar de la lección de listas.

> [!nota] Esta lección en Swift
>
> [Hojas y alertas](/cursos/swift/interfaces/hojas-y-alertas.html): la misma app con `.sheet` y `.alert`. En SwiftUI, la hoja se cierra desde dentro con `@Environment(\.dismiss)`, y el botón para crear va en la barra de arriba, porque en iPhone no se usan botones flotantes.
