---
titulo: "Pantallas que se describen"
resumen: "Qué es una interfaz declarativa, cómo está hecha una app de Compose (`MainActivity`, `setContent` y funciones `@Composable`), cómo crear tu primer composable con parámetros y verlo con `@Preview`."
minutos: 16
orden: 1
---

Hay dos formas de construir una pantalla. La antigua, llamada **imperativa**, se parece a dar órdenes: "crea una etiqueta, ponle este texto, colócala aquí; cuando pulsen el botón, busca la etiqueta y cámbiale el texto". Así se hacían las apps de Android con diseños en XML y `findViewById`. Funciona, pero cada cambio es una orden más, y es fácil que la pantalla acabe mostrando algo que no cuadra con los datos.

Jetpack Compose usa la forma **declarativa**: tú **describes** cómo debe verse la pantalla para los datos que tienes ahora, y Compose la dibuja. Cuando los datos cambian, no das órdenes: Compose vuelve a ejecutar tu descripción y actualiza solo lo que cambió.

| Imperativa | Declarativa (Compose) |
| --- | --- |
| "Cambia el texto de la etiqueta a 3" | "La etiqueta muestra el número de tareas" |
| Tú mantienes la pantalla al día | La pantalla siempre refleja los datos |
| Un olvido deja la pantalla desactualizada | No hay nada que olvidar |

## El proyecto del módulo

Crea un proyecto nuevo igual que en [Tu primera app](/cursos/kotlin/primeros-pasos/tu-primera-app.html): **New Project → Empty Activity**, con el nombre `Interfaces`, guardado en `curso-kotlin/modulo-4`, **Minimum SDK** en API 35 y **Kotlin DSL**. El paquete será algo como `com.tunombre.interfaces`.

## Cómo está hecha una app

Abre `MainActivity.kt`. La parte de arriba es el **punto de partida** de la app:

```kotlin title="MainActivity.kt"
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            InterfacesTheme {
                Scaffold(modifier = Modifier.fillMaxSize()) { innerPadding ->
                    Greeting(
                        name = "Android",
                        modifier = Modifier.padding(innerPadding)
                    )
                }
            }
        }
    }
}
```

- Una **actividad** (*activity*) es una ventana de Android. `MainActivity` hereda de `ComponentActivity`, como viste en la lección de [herencia](/cursos/kotlin/objetos/herencia.html), y Android llama a su `onCreate` al abrir la app. Es tu `main`.
- `setContent { … }` dice qué se muestra en la ventana. Dentro, todo es Compose.
- `InterfacesTheme` aplica los colores y las letras de tu app (vive en el paquete `ui.theme`, que creó el asistente).
- `Scaffold` es el **armazón** de una pantalla: más adelante le pondrás una barra de título y botones. Su `innerPadding` es el espacio que ocupan las barras del sistema (la hora, la batería y la barra de navegación).

> [!nota] De borde a borde
>
> Desde Android 15, las apps se dibujan **de borde a borde**: ocupan toda la pantalla, también detrás de la barra de estado. `enableEdgeToEdge()` lo prepara, y `Modifier.padding(innerPadding)` aparta tu contenido de las barras para que no quede tapado. Por eso lo verás en todas las pantallas.

Esta parte casi nunca la tocarás. Lo que cambiarás es lo que hay dentro del `Scaffold`.

## Qué es un composable

En Compose, cada cosa que se ve se crea con una **función componible** (*composable*): un texto, una imagen, un botón y también una pantalla entera. Son funciones normales de Kotlin con una marca delante, `@Composable`:

```kotlin
@Composable
fun Greeting(name: String, modifier: Modifier = Modifier) {
    Text(
        text = "Hello $name!",
        modifier = modifier
    )
}
```

- `@Composable` es una **anotación**: le dice a Compose que esta función describe un trozo de pantalla. Solo se puede llamar desde otra función `@Composable`.
- No devuelve nada. En lugar de devolver la pantalla, la **emite**: cada composable que llama (aquí, `Text`) se añade a la pantalla.
- Su nombre empieza con **mayúscula**, aunque es una función. Es la convención de Compose: se leen como piezas (`Text`, `Greeting`), no como acciones.
- `modifier: Modifier = Modifier` es un parámetro con valor por defecto, como en [parámetros y argumentos](/cursos/kotlin/fundamentos/parametros-y-argumentos.html). Sirve para que quien use la pieza le ajuste el tamaño o el margen. Lo verás a fondo en la lección de modificadores; por ahora, basta con saber que todo composable que hagas lo recibe y se lo pasa a lo que tiene dentro.

Los composables se construyen **unos con otros**: tu pantalla contiene una columna, que contiene un texto y una imagen. Es como un juego de construcción en el que cada pieza puede contener otras.

## Tu primer composable

Como en los módulos anteriores, cada lección irá en su propio **paquete**. En el panel **Project**, abre `app → kotlin+java`, haz clic derecho sobre `com.tunombre.interfaces` → **New → Package** y escribe `pantallas`. Luego clic derecho sobre ese paquete → **New → Kotlin Class/File → File**, y llámalo `Bienvenida`:

```kotlin title="Bienvenida.kt"
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun Bienvenida(modifier: Modifier = Modifier) {
    Column(modifier = modifier) {
        Text("📝")
        Text("Mis tareas")
        Text("Organiza tu día")
    }
}

@Preview(showBackground = true)
@Composable
fun BienvenidaPreview() {
    InterfacesTheme {
        Bienvenida()
    }
}
```

Pulsa **Split**, arriba a la derecha del editor, y verás los tres textos, uno debajo de otro, en la esquina de arriba.

- `Column` coloca su contenido de arriba abajo. Lo que va entre sus llaves es una **lambda**, escrita detrás de los paréntesis como aprendiste en [closures y lambdas](/cursos/kotlin/fundamentos/closures-y-lambdas.html).
- Dentro de la lambda, cada línea llama a un composable, y cada uno se añade a la columna en ese orden.
- `@Preview` no forma parte de la app: le dice a Android Studio qué mostrar en la vista previa. `showBackground = true` le pone fondo blanco. La función de vista previa no recibe parámetros y envuelve la pieza en el tema, para que se vea con los colores de la app.

> [!nota] Las importaciones
>
> Los ejemplos muestran las líneas `import` completas, para que no falte ninguna. Si escribes el código a mano, Android Studio te ofrece añadir cada una: cuando un nombre salga en rojo, pon el cursor encima y pulsa <kbd>Alt</kbd> + <kbd>Intro</kbd> (en Mac, <kbd>⌥</kbd> + <kbd>Intro</kbd>). La primera línea del archivo, `package com.tunombre.interfaces.pantallas`, la pone Android Studio y no aparece en los ejemplos.

> [!consejo] La vista previa también se toca
>
> Encima de cada vista previa hay un botón para el **modo interactivo** (un dedo pulsando). Con él activado, la vista funciona de verdad: cuando tengas botones y campos podrás pulsarlos y escribir en ellos sin ejecutar la app.

## Composables con datos

Un composable es una función, así que recibe datos como parámetros:

```kotlin title="Saludo.kt"
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import com.tunombre.interfaces.ui.theme.InterfacesTheme

@Composable
fun Saludo(nombre: String, modifier: Modifier = Modifier) {
    Text("¡Hola, $nombre!", modifier = modifier)
}

@Preview(showBackground = true)
@Composable
fun SaludoPreview() {
    InterfacesTheme {
        Saludo(nombre = "Ana")
    }
}

@Preview(name = "Nombre largo", showBackground = true)
@Composable
fun SaludoLargoPreview() {
    InterfacesTheme {
        Saludo(nombre = "María de los Ángeles")
    }
}
```

- `nombre: String` es un dato que el composable recibe de fuera. Para usarlo hay que dárselo: `Saludo(nombre = "Ana")`.
- Las dos funciones con `@Preview` aparecen una al lado de la otra, cada una con su nombre (`name`). Así compruebas de un vistazo cómo queda la pieza con datos distintos.

Esta es la idea central de Compose: **la pantalla es una función de los datos**. Con "Ana" muestra un saludo; con otro nombre, otro. Nunca le dices "cambia el texto": le das otros datos.

## Mostrarlo en la app

La vista previa es para diseñar, pero la app sigue mostrando `Greeting`. En `MainActivity.kt`, cambia lo que hay dentro del `Scaffold` para que use tus composables:

```kotlin title="MainActivity.kt"
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import com.tunombre.interfaces.pantallas.Bienvenida
import com.tunombre.interfaces.pantallas.Saludo
import com.tunombre.interfaces.ui.theme.InterfacesTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            InterfacesTheme {
                Scaffold(modifier = Modifier.fillMaxSize()) { innerPadding ->
                    Column(modifier = Modifier.padding(innerPadding)) {
                        Bienvenida()
                        Saludo(nombre = "Ana")
                    }
                }
            }
        }
    }
}
```

Puedes borrar las funciones `Greeting` y `GreetingPreview` del final del archivo: ya no se usan. Ejecuta con el ▶ en el emulador. Tus composables se usan igual que los de Compose: `Bienvenida()` es una pieza más, como `Text`.

En las próximas lecciones crearás un paquete y un archivo por ejemplo, y lo verás en la vista previa. Cuando quieras verlo en el emulador, llámalo dentro del `Scaffold`.

> [!resumen] En resumen
>
> En una interfaz declarativa describes cómo se ve la pantalla para los datos actuales, y Compose la dibuja y la actualiza. Una app empieza en `MainActivity`: su `setContent` dice qué se muestra, y el `Scaffold` reserva el espacio de las barras del sistema con `innerPadding`. Cada pieza de pantalla es una función `@Composable`, con nombre en mayúscula, que no devuelve nada sino que emite su contenido. Los composables se combinan (`Column` los apila), reciben datos como parámetros y se ven en la vista previa gracias a `@Preview`.

> [!ejercicio] Practica
>
> 1. Añade un cuarto texto a `Bienvenida` con la fecha de hoy escrita a mano.
> 2. Crea un composable `Tarjeta` con dos parámetros, `titulo` y `detalle`, que los muestre en una `Column`. Añade dos vistas previas con datos distintos.
> 3. Usa tres `Tarjeta` distintas en `MainActivity` y ejecuta la app en el emulador.
> 4. Dale a `nombre` un valor por defecto en `Saludo`: `nombre: String = "Mundo"`. ¿Cómo cambia la forma de llamarlo?

> [!nota] Esta lección en Swift
>
> [Pantallas que se describen](/cursos/swift/interfaces/pantallas-declarativas.html): la misma idea con SwiftUI, donde cada vista es un `struct` que adopta `View`.
