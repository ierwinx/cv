---
titulo: "Navegar entre pantallas"
resumen: "Pasar de una lista a su detalle con Navigation 3: claves `NavKey`, una pila guardable con `rememberNavBackStack` y `NavDisplay`; barras con `Scaffold` y `TopAppBar`, filas con `ListItem`, y añadir bibliotecas al proyecto con el catálogo de versiones."
minutos: 20
orden: 9
---

Casi ninguna app cabe en una sola pantalla. Tocas un correo y se abre; tocas un ajuste y entras en él; arriba aparece una flecha para volver. Esa forma de moverse, de una lista a su detalle y de vuelta, se llama **navegación en pila**: cada pantalla nueva se pone **encima** de la anterior, y al volver se quita.

En esta lección harás un libro de recetas: una lista de recetas y, al tocar una, la pantalla con sus pasos. Lo harás con **Navigation 3**, la biblioteca de navegación de Jetpack pensada para Compose.

## Añadir la biblioteca

Navigation 3 no viene incluida en el proyecto: hay que añadirla, como añadiste las corrutinas en el módulo anterior. Los proyectos de Android Studio no escriben las bibliotecas directamente en `build.gradle.kts`, sino en un **catálogo de versiones**: el archivo `gradle/libs.versions.toml`, en **Gradle Scripts**. Ábrelo y añade estas líneas, cada una en su apartado (los apartados ya existen; los `…` son lo que ya había):

```texto title="gradle/libs.versions.toml"
[versions]
…
navigation3 = "1.2.0"

[libraries]
…
androidx-navigation3-runtime = { group = "androidx.navigation3", name = "navigation3-runtime", version.ref = "navigation3" }
androidx-navigation3-ui = { group = "androidx.navigation3", name = "navigation3-ui", version.ref = "navigation3" }

[plugins]
…
kotlin-serialization = { id = "org.jetbrains.kotlin.plugin.serialization", version.ref = "kotlin" }
```

- `[versions]` guarda los números de versión, con un nombre. Si hay una más nueva cuando leas esto, también vale.
- `[libraries]` describe cada biblioteca: quién la publica (`group`), su nombre y qué versión usa.
- `[plugins]` describe complementos del compilador. Este, el de **serialización**, permite convertir objetos en texto para guardarlos. Usa la misma versión que Kotlin (`kotlin`, que ya estaba en el catálogo).

El catálogo solo las **describe**. Para usarlas, abre `build.gradle.kts (Module :app)` y añade el complemento arriba y las bibliotecas en `dependencies`:

```kotlin title="build.gradle.kts (Module :app)"
plugins {
    // …los que ya había
    alias(libs.plugins.kotlin.serialization)
}

dependencies {
    // …las que ya había
    implementation(libs.androidx.navigation3.runtime)
    implementation(libs.androidx.navigation3.ui)
}
```

Y en el otro `build.gradle.kts`, el del proyecto (**Project: Interfaces**), añade una línea en su bloque `plugins`:

```kotlin title="build.gradle.kts (Project: Interfaces)"
alias(libs.plugins.kotlin.serialization) apply false
```

Fíjate en cómo se nombran: en el catálogo, `androidx-navigation3-ui`; en Gradle, `libs.androidx.navigation3.ui`. Los guiones se convierten en puntos. Pulsa **Sync Now** en la barra que aparece arriba del editor y espera a que Gradle descargue todo.

> [!nota] ¿Por qué un catálogo?
>
> En un proyecto con varios módulos, cada uno con su `build.gradle.kts`, el catálogo hace que todas las versiones estén en un único archivo: para actualizar una biblioteca, cambias un número en un solo sitio. Android Studio además te avisa en el catálogo cuando hay versiones nuevas.

## Las claves de cada pantalla

En Navigation 3, cada pantalla se representa con una **clave** (*key*): un objeto que dice qué pantalla es y con qué datos. Para el libro de recetas hacen falta dos:

```kotlin
@Serializable
data object InicioDeRecetas : NavKey

@Serializable
data class RecetaElegida(val id: Int) : NavKey
```

- `InicioDeRecetas` es la lista. No necesita datos, así que es un `data object`, como los de las [enumeraciones con datos](/cursos/kotlin/objetos/enumeraciones-con-datos.html).
- `RecetaElegida(id)` es el detalle de una receta. Lleva el `id` de la receta, no la receta entera: las claves deben ser **pequeñas**, porque se guardan.
- Las dos adoptan la interfaz `NavKey` y llevan **`@Serializable`**: así Navigation 3 puede guardarlas, y la pila sobrevive al girar el teléfono o a que Android cierre la app en segundo plano.

## La lista y el detalle

Crea el paquete `navegacion`. Además, añade con **Vector Asset** el icono `arrow back` con el nombre `flecha_atras`.

```kotlin title="LibroDeRecetas.kt"
import androidx.compose.foundation.clickable
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import com.tunombre.interfaces.R
import com.tunombre.interfaces.ui.theme.InterfacesTheme
import kotlinx.serialization.Serializable

data class Receta(
    val id: Int,
    val nombre: String,
    val emoji: String,
    val minutos: Int,
    val pasos: List<String>
)

val recetasDeEjemplo = listOf(
    Receta(1, "Café de olla", "☕", 15, listOf(
        "Hierve el agua con la canela y el piloncillo.",
        "Añade el café y apaga el fuego.",
        "Deja reposar 5 minutos y cuela.",
    )),
    Receta(2, "Guacamole", "🥑", 10, listOf(
        "Machaca los aguacates.",
        "Pica cebolla, jitomate, chile y cilantro.",
        "Mezcla todo con sal y limón.",
    )),
    Receta(3, "Quesadillas", "🌮", 8, listOf(
        "Calienta las tortillas en el comal.",
        "Pon queso encima y dóblalas.",
        "Déjalas hasta que el queso se derrita.",
    )),
)

@Serializable
data object InicioDeRecetas : NavKey

@Serializable
data class RecetaElegida(val id: Int) : NavKey

@Composable
fun LibroDeRecetas(modifier: Modifier = Modifier) {
    val pila = rememberNavBackStack(InicioDeRecetas)

    NavDisplay(
        backStack = pila,
        onBack = { pila.removeLastOrNull() },
        modifier = modifier,
        entryProvider = entryProvider {
            entry<InicioDeRecetas> {
                ListaDeRecetas(
                    alElegir = { receta -> pila.add(RecetaElegida(receta.id)) },
                    alSorprender = { pila.add(RecetaElegida(recetasDeEjemplo.random().id)) }
                )
            }
            entry<RecetaElegida> { clave ->
                val receta = recetasDeEjemplo.first { it.id == clave.id }
                DetalleDeReceta(receta = receta, alVolver = { pila.removeLastOrNull() })
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ListaDeRecetas(alElegir: (Receta) -> Unit, alSorprender: () -> Unit) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Recetas") },
                actions = {
                    TextButton(onClick = alSorprender) { Text("Sorpréndeme") }
                }
            )
        }
    ) { relleno ->
        LazyColumn(contentPadding = relleno) {
            items(recetasDeEjemplo, key = { it.id }) { receta ->
                ListItem(
                    leadingContent = { Text(receta.emoji, style = MaterialTheme.typography.titleLarge) },
                    headlineContent = { Text(receta.nombre) },
                    trailingContent = { Text("${receta.minutos} min") },
                    modifier = Modifier.clickable { alElegir(receta) }
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun DetalleDeReceta(receta: Receta, alVolver: () -> Unit) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(receta.nombre) },
                navigationIcon = {
                    IconButton(onClick = alVolver) {
                        Icon(painterResource(R.drawable.flecha_atras), contentDescription = "Volver")
                    }
                }
            )
        }
    ) { relleno ->
        LazyColumn(contentPadding = relleno) {
            item {
                ListItem(headlineContent = {
                    Text("Pasos", style = MaterialTheme.typography.titleMedium)
                })
            }
            itemsIndexed(receta.pasos) { numero, paso ->
                ListItem(headlineContent = { Text("${numero + 1}. $paso") })
            }
            item {
                ListItem(headlineContent = { Text("Listo en ${receta.minutos} minutos ${receta.emoji}") })
            }
        }
    }
}

@Preview(showBackground = true)
@Composable
fun LibroDeRecetasPreview() {
    InterfacesTheme {
        LibroDeRecetas()
    }
}
```

Esta vez, en lugar de ponerla dentro del `Scaffold` de `MainActivity`, sustituye el `Scaffold` entero: cada pantalla del libro trae el suyo.

```kotlin
setContent {
    InterfacesTheme {
        LibroDeRecetas()
    }
}
```

Ejecuta la app y toca una receta: la pantalla de detalle aparece encima, con una flecha arriba para volver. También puedes volver con el gesto de atrás del sistema (deslizar desde el borde izquierdo o derecho de la pantalla).

## La navegación, pieza a pieza

**`rememberNavBackStack(InicioDeRecetas)`** crea la **pila**: una lista de claves que empieza con la de la lista de recetas. Como las claves son `@Serializable`, la pila se guarda sola, igual que con `rememberSaveable`.

**`NavDisplay`** muestra la pantalla de la **última** clave de la pila y anima los cambios. Recibe tres cosas:

- `backStack`: la pila que debe seguir.
- `onBack`: qué hacer cuando la persona hace el gesto de atrás. Lo normal es quitar la última clave: `pila.removeLastOrNull()`.
- `entryProvider`: cómo se dibuja cada tipo de clave. Dentro, `entry<InicioDeRecetas> { … }` dice "para esta clave, muestra la lista" y `entry<RecetaElegida> { clave -> … }`, "para esta, muestra el detalle de la receta con ese `id`".

**Navegar es cambiar una lista.** Al elegir una receta, `pila.add(RecetaElegida(receta.id))` pone su clave encima, y `NavDisplay` muestra su pantalla. Al volver, `removeLastOrNull()` la quita. El botón **Sorpréndeme** hace lo mismo con una receta al azar (`random()`). Para volver al principio de golpe, quitarías todo menos la primera.

**Las pantallas no conocen la pila.** `ListaDeRecetas` recibe dos lambdas, `alElegir` y `alSorprender`, y `DetalleDeReceta` recibe `alVolver`. No saben nada de Navigation 3: avisan de lo que pasó, y quien las usa decide adónde ir. Es la elevación del estado de la lección anterior, aplicada a la navegación, y hace que cada pantalla se pueda previsualizar sola.

## Las barras: `Scaffold` y `TopAppBar`

**`Scaffold`**, el armazón que ya conocías, tiene sitios para las piezas típicas de una pantalla: `topBar` (la barra de arriba), `bottomBar`, `floatingActionButton`… Su lambda recibe el `relleno` que ocupan esas barras.

**`TopAppBar`** es la barra de arriba: un `title`, un `navigationIcon` a la izquierda (la flecha de volver) y `actions` a la derecha (los botones de la pantalla). Se coloca sola debajo de la barra de estado del teléfono.

**`@OptIn(ExperimentalMaterial3Api::class)`**: `TopAppBar` está marcada como **experimental**, porque Google aún puede cambiar algún detalle. Para usarla, hay que **aceptarlo** expresamente con esta anotación. Sin ella, Android Studio da el error `This material API is experimental and is likely to change or to be removed in the future`. Es habitual en Material 3: te lo encontrarás en varias piezas.

**`LazyColumn(contentPadding = relleno)`** aplica el relleno del `Scaffold` **dentro** de la lista. Así, la primera fila empieza debajo de la barra, pero al desplazarte las filas pasan por detrás de ella.

**`ListItem`** es la fila estándar de Material: un `headlineContent` (el texto principal) y, si quieres, `leadingContent` (lo de la izquierda), `supportingContent` (un texto secundario debajo) y `trailingContent` (lo de la derecha). Con `Modifier.clickable { … }`, toda la fila se puede tocar.

**`itemsIndexed`** es como `items`, pero da también la posición de cada elemento, como `withIndex()`.

> [!resumen] En resumen
>
> Las bibliotecas se describen en `gradle/libs.versions.toml` y se añaden en `dependencies` con `implementation(libs.…)`. En Navigation 3, cada pantalla tiene una clave `@Serializable` que adopta `NavKey`; `rememberNavBackStack` crea la pila, una lista de claves que se guarda sola; y `NavDisplay` muestra la última, con un `entryProvider` que dice cómo se dibuja cada tipo de clave. Navegar es añadir claves a la pila y volver, quitarlas. `Scaffold` con `TopAppBar` (que pide `@OptIn(ExperimentalMaterial3Api::class)`) da a cada pantalla su barra, y `ListItem` es la fila estándar.

> [!ejercicio] Practica
>
> 1. Añade una cuarta receta a los ejemplos.
> 2. En `DetalleDeReceta`, añade al final un `item` "Prueba también" con un `ListItem` por cada una de las **otras** recetas que, al tocarlo, abra su detalle. Pista: `DetalleDeReceta` necesitará otra lambda, `alElegir`.
> 3. Haz que **Sorpréndeme** nunca elija una receta que ya está abierta encima.
> 4. Añade a la barra del detalle, en `actions`, un `IconButton` con el icono `favorite` que, de momento, solo haga `println("Favorita")`.

> [!nota] Esta lección en Swift
>
> [Navegar entre pantallas](/cursos/swift/interfaces/navegacion.html): el mismo libro de recetas con `NavigationStack`, donde la pila también es un array que controlas tú, y la barra con su botón de volver viene incluida.
