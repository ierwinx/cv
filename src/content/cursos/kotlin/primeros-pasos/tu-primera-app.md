---
titulo: "Tu primera app"
resumen: "Instalas Android Studio, creas una app con Jetpack Compose para Android 15 (API 35) en adelante, la abres en el emulador y cambias lo que muestra."
minutos: 18
orden: 8
---

Antes de meternos en los fundamentos, vas a ver hacia dónde vamos: una app de verdad, abierta en un teléfono Android. **No hace falta que entiendas el código todavía.** Solo vas a crear el proyecto, ejecutarlo y cambiar un texto. Todo lo demás lo aprenderás con calma en los próximos módulos.

## Instalar Android Studio

Android Studio es el editor oficial para hacer apps de Android. Lo hace Google sobre IntelliJ IDEA, así que mucho te sonará.

1. Descárgalo de [developer.android.com/studio](https://developer.android.com/studio) e instálalo como cualquier otra aplicación.
2. Al abrirlo por primera vez aparece un asistente. Elige la instalación **Standard** y acepta las licencias. El asistente descarga el **SDK de Android** (las bibliotecas para compilar apps) y el **emulador** (un teléfono Android que corre dentro de tu computadora).
3. Espera. Son varios gigas y tarda un buen rato.

> [!nota] ¿Y el JDK?
>
> Android Studio trae el suyo propio, así que no necesitas configurar nada. El JDK 21 que instalaste sigue sirviendo para tus programas de consola en IntelliJ IDEA.

## Crear el proyecto

1. En la ventana de bienvenida, pulsa **New Project**.
2. En la lista **Phone and Tablet**, elige **Empty Activity** (la que muestra un diseño en blanco) y pulsa **Next**.
3. Rellena las opciones:

| Opción | Qué poner |
| --- | --- |
| Name | `Mi Primera App` |
| Package name | `com.tunombre.miprimeraapp` (se rellena solo; cambia `tunombre`) |
| Save location | tu carpeta `curso-kotlin/modulo-0` |
| Minimum SDK | **API 35 ("VanillaIceCream"; Android 15.0)** |
| Build configuration language | **Kotlin DSL (build.gradle.kts)** |

4. Pulsa **Finish**. Como en IntelliJ, Gradle tiene que preparar el proyecto: espera a que termine la barra de progreso de abajo antes de tocar nada.

> [!nota] ¿Por qué API 35 y no la más baja posible?
>
> El **Minimum SDK** es la versión más antigua de Android en la que podrá instalarse tu app. Cuanto más baja, a más teléfonos llega, pero menos herramientas modernas puedes usar sin escribir alternativas para los sistemas viejos. Android 15 es el equilibrio que hemos elegido para este curso: nos deja escribir Android actual sin parches.

## Crear un teléfono virtual

Para ejecutar la app necesitas un teléfono. En el panel derecho, abre **Device Manager** (o **View → Tool Windows → Device Manager**).

- Si ya aparece un dispositivo en la lista, el asistente lo creó por ti: úsalo.
- Si está vacía, pulsa **+ → Create Virtual Device**, elige un modelo **Pixel**, y en la imagen del sistema elige una versión de **API 35 o superior** (la más reciente está bien). Descárgala si hace falta y pulsa **Finish**.

## Ejecutarla en el emulador

Arriba, junto al nombre `app`, comprueba que está seleccionado tu teléfono virtual y pulsa el **▶ verde** (<kbd>Shift</kbd> + <kbd>F10</kbd>; en Mac, <kbd>Control</kbd> + <kbd>R</kbd>).

La primera vez tarda: Gradle compila la app y el emulador arranca un Android completo. Al terminar verás, arriba a la izquierda de la pantalla del teléfono, el texto **Hello Android!**.

> [!consejo] El emulador es un Android de verdad
>
> Puedes salir a la pantalla de inicio con el botón de inicio de la barra lateral del emulador y verás el icono de tu app junto a las demás. Puedes girarlo con los botones de rotar. Si tienes un teléfono Android, también se puede instalar ahí; lo veremos más adelante.

## Echar un vistazo al código

En el panel de la izquierda, abre `app → kotlin+java → com.tunombre.miprimeraapp → MainActivity.kt`. Es la pantalla de la app. La parte que te interesa está hacia el final, y se parece a esto (puede variar un poco entre versiones de Android Studio):

```kotlin title="MainActivity.kt"
@Composable
fun Greeting(name: String, modifier: Modifier = Modifier) {
    Text(
        text = "Hello $name!",
        modifier = modifier
    )
}

@Preview(showBackground = true)
@Composable
fun GreetingPreview() {
    MiPrimeraAppTheme {
        Greeting("Android")
    }
}
```

Sin entrar en detalles, se lee casi como una descripción:

- `Greeting` ("saludo") es una pieza de pantalla que muestra un texto (`Text`).
- El texto es `"Hello $name!"`: el `$name` se sustituye por el nombre que recibe, que más arriba en el archivo es `"Android"`.
- `@Preview` le dice a Android Studio que muestre esa pieza en el panel de vista previa.

Las palabras `@Composable`, `fun`, `Modifier` o el `class MainActivity` de más arriba son justo lo que aprenderás en los próximos módulos. Hoy no te hacen falta.

## Cambiar lo que muestra

Arriba a la derecha del editor hay tres botones: **Code**, **Split** y **Design**. Pulsa **Split** para ver el código y la vista previa a la vez. Ahora cambia el texto:

```kotlin title="MainActivity.kt"
Text(
    text = "¡Hola, $name! Esta es mi primera app",
    modifier = modifier
)
```

La vista previa se actualiza al momento (si te lo pide, pulsa el botón de refrescar). Después busca, más arriba en el archivo, la línea `name = "Android",` y cambia `"Android"` por tu nombre.

Cuando te guste, pulsa el ▶ para verlo en el emulador.

> [!error] La vista previa no se muestra
>
> Si hay un error de escritura en el código, la vista previa no puede dibujar nada hasta que lo arregles: busca el subrayado rojo en el editor. Si el código está bien, pulsa **Build → Make Project** y espera a que termine.

## Dónde está el Android 15

Abre `Gradle Scripts → build.gradle.kts (Module :app)` y busca esta línea:

```kotlin title="build.gradle.kts (Module :app)"
minSdk = 35
```

Ahí está lo que elegiste en el asistente. Cerca verás también `targetSdk` y `compileSdk`, con números más altos: son la versión de Android para la que se compila y se prueba la app, y Android Studio los pone en la más reciente. No los toques.

> [!resumen] En resumen
>
> Android Studio crea apps de Android; la plantilla **Empty Activity** crea una con Jetpack Compose. En cada proyecto del curso: **Minimum SDK** en API 35 (Android 15) y **Kotlin DSL** para los ajustes de Gradle. La app se ejecuta en un teléfono virtual del **Device Manager**, y el modo **Split** muestra la vista previa mientras escribes.

> [!ejercicio] Hazla tuya
>
> 1. Cambia el texto por un saludo con tu nombre.
> 2. Cambia también el nombre que usa `GreetingPreview` y comprueba que la vista previa lo refleja.
> 3. Gira el emulador y mira cómo se recoloca el texto.
> 4. Sal a la pantalla de inicio del emulador, busca el icono de tu app y ábrela desde ahí.
> 5. Abre `build.gradle.kts (Module :app)` y localiza `minSdk`, `targetSdk` y `compileSdk`.

> [!nota] Esta lección en Swift
>
> [Tu primera app](/cursos/swift/primeros-pasos/tu-primera-app.html): la misma app, con SwiftUI en el simulador de iPhone y en tu Mac.
