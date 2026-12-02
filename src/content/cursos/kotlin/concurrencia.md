---
titulo: "Concurrencia: corrutinas"
icono: "⚡"
orden: 3
resumen: "Esperar sin congelar el programa con funciones `suspend`, lanzar trabajo a la vez con `async`, `launch` y ámbitos, cancelarlo, elegir el hilo adecuado y recibir valores que llegan poco a poco con `Flow`."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Explicar por qué una app no puede quedarse esperando y qué es el hilo principal
> - Escribir y llamar funciones `suspend`
> - Lanzar varias operaciones a la vez con `async`, `launch` y `coroutineScope`
> - Manejar errores y cancelar trabajo que ya no hace falta
> - Elegir dónde corre cada cosa con los *dispatchers* y sacar del hilo principal el trabajo pesado
> - Compartir datos entre corrutinas sin errores
> - Recibir valores que llegan poco a poco, con `Flow`

Hasta ahora, tus programas hacían una cosa detrás de otra, y cada una terminaba al instante. Las apps de verdad pasan mucho tiempo **esperando**: a que responda un servidor, a que se lea un archivo, a que termine un cálculo largo. Si la app se queda quieta mientras espera, la pantalla se congela y Android acaba mostrando el temido aviso "La aplicación no responde".

La **concurrencia** es el arte de esperar sin quedarse quieto: empezar algo, seguir con otra cosa y recoger el resultado cuando esté listo. Es uno de los temas con fama de difíciles, pero Kotlin lo resuelve con las **corrutinas**: código asíncrono que se lee como el normal, de arriba abajo. Son la forma recomendada por Google para todo el trabajo asíncrono en Android.

## Un proyecto nuevo, con corrutinas

Crea un proyecto nuevo de IntelliJ IDEA llamado `Concurrencia`, igual que los anteriores (Kotlin, Gradle, JDK 21), y sigue usando **un paquete por lección**.

Las corrutinas no vienen dentro del lenguaje, sino en una **biblioteca** oficial de JetBrains, `kotlinx.coroutines`. Para usarla, abre `build.gradle.kts` y añade una línea en el bloque `dependencies`:

```kotlin title="build.gradle.kts"
dependencies {
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-core:1.11.0")
    testImplementation(kotlin("test"))
}
```

- `implementation(…)` le dice a Gradle: "este proyecto usa esta biblioteca; descárgala e inclúyela".
- El texto entre comillas la identifica: quién la publica (`org.jetbrains.kotlinx`), su nombre (`kotlinx-coroutines-core`) y su versión (`1.11.0`). Si hay una más nueva cuando leas esto, también vale.

Al cambiar el archivo, IntelliJ muestra un pequeño botón con un elefante (**Load Gradle Changes**) arriba a la derecha del editor. Púlsalo y espera a que Gradle descargue la biblioteca. Es la primera vez que añades una **dependencia**: en Android harás esto a menudo.

> [!nota] ¿Y en Android?
>
> En un proyecto de Android Studio no hace falta: las bibliotecas de Jetpack ya traen las corrutinas, junto con la versión para Android (`kotlinx-coroutines-android`).

Muchos ejemplos **simulan** esperas, como una descarga que tarda un segundo, para que veas la diferencia de tiempos sin depender de internet. En el módulo de datos y red cambiarás esas esperas simuladas por descargas reales.

Todos los ejemplos están probados con Kotlin 2 y `kotlinx.coroutines` 1.11.
