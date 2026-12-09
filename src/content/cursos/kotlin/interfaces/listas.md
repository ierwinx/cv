---
titulo: "Listas"
resumen: "Mostrar colecciones de datos con `LazyColumn` e `items`: por qué cada elemento necesita una clave única, filas que cambian al tocarlas, borrar deslizando con `SwipeToDismissBox` y qué mostrar cuando la lista está vacía."
minutos: 18
orden: 7
---

Contactos, canciones, mensajes, tareas: casi todas las apps tienen una **lista**. En Compose se hacen con `LazyColumn`, que muestra filas que se desplazan con el dedo, e `items`, que crea una fila por cada elemento de una lista.

Para esta lección, crea el paquete `listas` y añade con **Vector Asset** tres iconos: `star` (llámalo `estrella`), `star outline` (`estrella_borde`) y `delete` (`basura`).

## Los datos: elementos con clave

Antes de mostrar una lista, Compose necesita saber **quién es quién**. Si borras el tercer contacto, tiene que saber qué fila quitar y animarla; si cambias uno, qué fila actualizar. Para eso, cada elemento debe tener una **clave** única.

```kotlin
data class Contacto(
    val nombre: String,
    val telefono: String,
    val favorito: Boolean = false,
    val id: String = UUID.randomUUID().toString()
)
```

- `UUID.randomUUID()` (de `java.util`) crea un identificador **universal único**, un código como `e621e1f8-c36c-495a-93fc-0c247a3e6e5f`. Cada vez sale uno distinto, así que cada contacto tiene el suyo, aunque dos se llamen igual.
- Va al final y con valor por defecto, para no tener que escribirlo al crear contactos.
- Lo guardamos como `String` porque las claves de una lista deben poder **guardarse** cuando Android recrea la pantalla, y un texto siempre se puede.

> [!aviso] No uses la posición como clave
>
> Podría parecer que la posición en la lista sirve de clave. Pero cuando borras el primer elemento, todos los demás cambian de posición, y Compose creería que han cambiado todos. La clave tiene que ir **con el dato**, no con su posición.

## La lista

```kotlin title="ListaDeContactos.kt"
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SwipeToDismissBox
import androidx.compose.material3.Text
import androidx.compose.material3.rememberSwipeToDismissBoxState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme
import java.util.UUID

data class Contacto(
    val nombre: String,
    val telefono: String,
    val favorito: Boolean = false,
    val id: String = UUID.randomUUID().toString()
)

@Composable
fun ListaDeContactos(modifier: Modifier = Modifier) {
    val contactos = remember {
        mutableStateListOf(
            Contacto("Ana López", "55 1234 5678"),
            Contacto("Luis Pérez", "55 8765 4321"),
            Contacto("Marta Ruiz", "33 2468 1357", favorito = true),
            Contacto("Pedro Gómez", "81 1357 2468"),
        )
    }

    if (contactos.isEmpty()) {
        Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            Text("Sin contactos", style = MaterialTheme.typography.titleLarge)
        }
        return
    }

    LazyColumn(modifier = modifier) {
        items(contactos, key = { it.id }) { contacto ->
            val estado = rememberSwipeToDismissBoxState()
            SwipeToDismissBox(
                state = estado,
                enableDismissFromStartToEnd = false,
                onDismiss = { contactos.remove(contacto) },
                backgroundContent = {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Red)
                            .padding(horizontal = 20.dp),
                        contentAlignment = Alignment.CenterEnd
                    ) {
                        Icon(painterResource(R.drawable.basura), contentDescription = "Borrar", tint = Color.White)
                    }
                }
            ) {
                Row(
                    modifier = Modifier
                        .background(MaterialTheme.colorScheme.surface)
                        .padding(start = 16.dp, top = 8.dp, bottom = 8.dp, end = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(contacto.nombre, style = MaterialTheme.typography.titleMedium)
                        Text(
                            contacto.telefono,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    IconButton(onClick = {
                        val i = contactos.indexOf(contacto)
                        contactos[i] = contacto.copy(favorito = !contacto.favorito)
                    }) {
                        Icon(
                            painter = painterResource(
                                if (contacto.favorito) R.drawable.estrella else R.drawable.estrella_borde
                            ),
                            contentDescription = if (contacto.favorito) "Quitar de favoritos" else "Añadir a favoritos",
                            tint = Color(0xFFFFB300)
                        )
                    }
                }
            }
            HorizontalDivider()
        }
    }
}

@Preview(showBackground = true)
@Composable
fun ListaDeContactosPreview() {
    InterfacesTheme {
        ListaDeContactos()
    }
}
```

En la vista previa interactiva o en el emulador verás cuatro filas con su estrella. Toca una estrella y desliza una fila hacia la izquierda.

## Pieza a pieza

**`LazyColumn`** es el contenedor de las listas. Se parece a una `Column`, pero es **perezosa** (*lazy*): solo crea las filas que caben en pantalla, y va creando las demás según te desplazas. Una lista de 10 000 contactos va igual de fluida que una de 4. Y ya se desplaza sola, sin `verticalScroll`.

**`items(contactos, key = { it.id }) { contacto -> … }`** crea una fila por elemento. La lambda de `key` dice cuál es la clave de cada uno. La lambda final recibe el elemento y describe su fila: cualquier composable sirve.

**El estado es la lista**. `mutableStateListOf(…)` crea una lista que Compose **vigila**: cuando añades, quitas o cambias un elemento, se entera y actualiza solo las filas afectadas. Como cualquier estado, va dentro de `remember`. Es `val` porque la lista es siempre la misma; lo que cambia es su contenido.

**La estrella** es un `IconButton`: un botón redondo hecho para llevar solo un icono. El icono depende del dato: `estrella` si es favorito y `estrella_borde` si no. Al pulsarlo, como `Contacto` es inmutable, se **sustituye** el contacto por una copia con `favorito` cambiado, en la misma posición (`indexOf` la encuentra). Así lo hacías en el [proyecto de tareas con tipos](/cursos/kotlin/objetos/proyecto-tareas-con-tipos.html).

**`SwipeToDismissBox`** envuelve cada fila y activa el gesto de **deslizar para borrar**:

- `state` guarda cuánto se ha deslizado. Se crea con `rememberSwipeToDismissBoxState()` dentro de cada fila, así que cada una tiene el suyo (Compose lo asocia a la clave de la fila).
- `enableDismissFromStartToEnd = false` desactiva el deslizamiento hacia la derecha; solo se borra deslizando hacia la izquierda.
- `onDismiss` se ejecuta cuando la fila ha salido de la pantalla: ahí la quitamos de la lista.
- `backgroundContent` es lo que asoma **detrás** de la fila al deslizarla: un fondo rojo con una papelera a la derecha.
- La fila lleva un fondo (`background(MaterialTheme.colorScheme.surface)`) para que el rojo de detrás no se transparente.

**La lista vacía**. Compose no trae una pantalla especial para "aquí no hay nada", así que la hacemos: si la lista está vacía, mostramos un texto centrado y salimos de la función con `return`. Borra los cuatro contactos para verla.

> [!nota] ¿Y al girar el teléfono?
>
> Esta lista usa `remember`, así que al girar el teléfono vuelve a los cuatro contactos de partida. `rememberSaveable` no sirve tan fácil con listas de tipos tuyos. La solución de verdad es sacar los datos de la pantalla, a un `ViewModel`, que verás dentro de unas lecciones.

> [!consejo] Listas de cosas simples
>
> Si los elementos son textos o números sin repetir, el propio valor sirve de clave: `items(listOf("Rojo", "Verde", "Azul"), key = { it }) { color -> Text(color) }`. Solo vale si **ningún valor se repite**: dos claves iguales hacen que la app se cierre.

## Filas fijas: `item`

Una `LazyColumn` también acepta filas sueltas con `item { … }`, y puedes mezclarlas con `items`. Es útil para un título encima de la lista:

```kotlin
LazyColumn {
    item {
        Text("Mis contactos", style = MaterialTheme.typography.headlineMedium)
    }
    items(contactos, key = { it.id }) { contacto ->
        Text(contacto.nombre)
    }
}
```

> [!resumen] En resumen
>
> `LazyColumn` muestra filas desplazables y solo crea las que se ven. `items(lista, key = { … }) { elemento -> … }` crea una fila por elemento, con una clave única (como un `UUID` en texto); `item { … }` añade una fila suelta. Si la lista es un `mutableStateListOf` dentro de `remember`, la pantalla sigue sus cambios. `SwipeToDismissBox` activa el deslizar para borrar, con su `state`, su `onDismiss` y lo que asoma detrás. Para la lista vacía, muestra otra cosa con un `if`.

> [!ejercicio] Practica
>
> 1. Añade un quinto contacto a la lista inicial.
> 2. Muestra los favoritos primero. Pista: en `items`, en lugar de `contactos`, recorre `contactos.sortedByDescending { it.favorito }`. ¿Siguen funcionando la estrella y el borrado? ¿Por qué?
> 3. Añade un `item` al principio que diga cuántos favoritos hay: `contactos.count { it.favorito }`.
> 4. Cambia el rojo fijo del fondo por el color de error del tema, `MaterialTheme.colorScheme.error`, y el blanco del icono por `MaterialTheme.colorScheme.onError`. Prueba la vista previa en modo oscuro: `@Preview(uiMode = Configuration.UI_MODE_NIGHT_YES)`.

> [!nota] Esta lección en Swift
>
> [Listas](/cursos/swift/interfaces/listas.html): la misma lista con `List` y `ForEach`, el borrado con `.onDelete` y la pantalla de lista vacía `ContentUnavailableView`, que en SwiftUI viene incluida.
