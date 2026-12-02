---
titulo: "El hilo principal: dispatchers"
resumen: "Qué decide en qué hilo corre una corrutina (los dispatchers `Main`, `Default` e `IO`), por qué un cálculo pesado congela la pantalla aunque esperar no lo haga, cómo sacarlo con `withContext` y escribir funciones seguras para el hilo principal."
minutos: 14
orden: 8
---

En la primera lección del módulo viste que el hilo principal dibuja la pantalla y que bloquearlo la congela. Desde entonces has aprendido a **esperar** sin bloquear. Pero quedaba el otro tipo de trabajo lento: **calcular**. Suspenderse no sirve de nada si el cálculo se hace en el propio hilo principal. En esta lección verás dónde corre cada corrutina y cómo mover el trabajo pesado fuera.

## Los dispatchers

Una corrutina no es un hilo: es un trabajo que **algún** hilo ejecuta. Quien decide cuál es su **dispatcher** ("despachador"). Kotlin trae tres:

| Dispatcher | Hilos | Para qué |
| --- | --- | --- |
| `Dispatchers.Main` | El hilo principal (solo en Android) | Tocar la interfaz y su estado. |
| `Dispatchers.Default` | Tantos como núcleos tenga el procesador | **Calcular**: procesar imágenes, ordenar, analizar datos. |
| `Dispatchers.IO` | Muchos, pensados para esperar | Operaciones que **bloquean** esperando: leer y escribir archivos, bibliotecas antiguas sin `suspend`. |

En Android, las corrutinas de `viewModelScope` y `rememberCoroutineScope()` corren en `Dispatchers.Main`, que ejecuta las corrutinas **de una en una** en el hilo principal. Es lo correcto: así pueden tocar la interfaz. Pero significa que lo que hagas en ellas, se hace en el hilo principal.

## Simular el hilo principal

`Dispatchers.Main` solo existe en Android. Para ver el problema en la terminal, vamos a simular el hilo principal con **`runBlocking`**: convierte el hilo de `main` en uno que ejecuta corrutinas de una en una, igual que el principal de Android. (Recuerda la lección de `launch`: `runBlocking` bloquea su hilo, así que en una app no lo usarás; aquí nos sirve justo por eso.)

Ahora, una corrutina simulará la pantalla: cada décima de segundo cuenta un "latido". Si la pantalla responde, los latidos avanzan; si el hilo principal está ocupado, se detienen. Y `calcular()` simula un cálculo pesado de 1,2 segundos, como en la lección de cancelar:

```kotlin title="Congelar.kt"
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TimeSource

fun trabajarUnRato() {
    val fin = TimeSource.Monotonic.markNow() + 400.milliseconds
    while (fin.hasNotPassedNow()) { }
}

fun calcular() {
    repeat(3) {
        trabajarUnRato()
    }
}

fun main() = runBlocking {
    var latidos = 0
    val pantalla = launch {
        while (true) {
            delay(100.milliseconds)
            latidos++
        }
    }

    calcular()
    println(if (latidos == 0) "La pantalla se congeló" else "La pantalla siguió respondiendo")

    pantalla.cancel()
}
```

```salida
La pantalla se congeló
```

- `fun main() = runBlocking { … }`: el `main` normal (sin `suspend`) ejecuta todo su contenido dentro de `runBlocking`, que también es un ámbito de corrutinas.
- La corrutina `pantalla` corre en el mismo hilo, el "principal".
- `calcular()` es una función normal: se ejecuta en el hilo principal. Durante 1,2 segundos lo tiene ocupado, y la corrutina `pantalla` no puede dar ni un latido.

## Sacar el cálculo: `withContext`

La solución es ejecutar el cálculo **en segundo plano**, en los hilos de `Dispatchers.Default`, mientras el principal queda libre. Se consigue con **`withContext`**, que ejecuta un bloque en otro dispatcher y espera su resultado:

```kotlin title="SegundoPlano.kt"
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TimeSource

fun trabajarUnRato() {
    val fin = TimeSource.Monotonic.markNow() + 400.milliseconds
    while (fin.hasNotPassedNow()) { }
}

suspend fun calcular() = withContext(Dispatchers.Default) {
    repeat(3) {
        trabajarUnRato()
    }
}

fun main() = runBlocking {
    var latidos = 0
    val pantalla = launch {
        while (true) {
            delay(100.milliseconds)
            latidos++
        }
    }

    calcular()
    println(if (latidos == 0) "La pantalla se congeló" else "La pantalla siguió respondiendo")

    pantalla.cancel()
}
```

```salida
La pantalla siguió respondiendo
```

- `withContext(Dispatchers.Default) { … }` ejecuta el bloque en un hilo de `Default` y **suspende** a quien lo llamó hasta que termina. Por eso `calcular()` ahora es `suspend`.
- Mientras el cálculo trabaja en otro hilo, el principal queda **libre**, y la corrutina `pantalla` sigue latiendo: unos doce latidos en 1,2 segundos.

> [!consejo] Esperar no congela; calcular sí
>
> Suspenderse en el hilo principal está bien: mientras una corrutina espera (un `delay`, una descarga con una biblioteca moderna), el hilo está libre. Lo que congela es **trabajar** en él: bucles largos, procesar imágenes, ordenar listas enormes, o llamar a funciones antiguas que bloquean. Solo eso necesita `withContext`.

## Funciones seguras para el hilo principal

`withContext` devuelve lo que devuelva su bloque, así que es perfecto para escribir funciones que calculan algo en segundo plano y lo devuelven:

```kotlin title="Filtro.kt"
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.TimeSource

fun trabajarUnRato() {
    val fin = TimeSource.Monotonic.markNow() + 400.milliseconds
    while (fin.hasNotPassedNow()) { }
}

fun mostrar(texto: String) {
    println("Pantalla: $texto")
}

suspend fun aplicarFiltro(foto: String): String = withContext(Dispatchers.Default) {
    trabajarUnRato()
    "$foto en blanco y negro"
}

fun main() = runBlocking {
    mostrar("Aplicando filtro…")
    val resultado = aplicarFiltro("playa.jpg")
    mostrar(resultado)
}
```

```salida
Pantalla: Aplicando filtro…
Pantalla: playa.jpg en blanco y negro
```

La función `aplicarFiltro` se encarga ella misma de cambiar de dispatcher. Quien la llama no tiene que saber nada: la llama desde el hilo principal como cualquier otra función `suspend`, y el resultado vuelve al hilo principal para mostrarlo. A esto se le llama ser **segura para el hilo principal** (*main-safe*), y es la regla de oro en Android: **toda función `suspend` debe poder llamarse desde el hilo principal sin congelarlo**. Si hace trabajo pesado, ella misma lo mueve con `withContext`.

> [!aviso] Kotlin no lo comprueba al compilar
>
> En Android, la interfaz solo se puede tocar desde el hilo principal; desde otro hilo, la app puede fallar. Pero Kotlin no lo comprueba al compilar: es responsabilidad tuya. La forma segura de trabajar es la de este ejemplo: las corrutinas de la interfaz corren en `Dispatchers.Main` (las de `viewModelScope` ya lo hacen), y solo los bloques de `withContext` salen de él, devolviendo su resultado.

> [!nota] Diferencia con Swift
>
> En Swift, el hilo principal es el **actor principal** (`@MainActor`), el trabajo pesado se saca marcando la función con `@concurrent`, y el compilador **sí** impide tocar el actor principal desde fuera sin `await`.

> [!resumen] En resumen
>
> El dispatcher decide en qué hilo corre una corrutina: `Main` (el principal, en Android), `Default` (cálculos) o `IO` (operaciones que bloquean). Suspenderse en el principal no lo bloquea, pero calcular en él lo congela. `withContext(Dispatchers.Default) { … }` ejecuta un bloque en segundo plano y devuelve su resultado. Las funciones `suspend` deben ser seguras para el hilo principal: si hacen trabajo pesado, ellas mismas lo mueven con `withContext`.

> [!ejercicio] Practica
>
> 1. En `Congelar.kt`, cambia `calcular()` para que dé 5 vueltas en lugar de 3. ¿Cambia el resultado? ¿Y en `SegundoPlano.kt`?
> 2. Imprime `Thread.currentThread().name` dentro y fuera del `withContext` de `Filtro.kt`. ¿Qué nombres aparecen?
> 3. En `Filtro.kt`, aplica el filtro a tres fotos **a la vez** con `async` y muestra los tres resultados. ¿Cuánto tarda? (Pista: cada `withContext` corre en su propio hilo de `Default`.)
> 4. Quita `withContext` de `aplicarFiltro` (deja el cuerpo normal). ¿Sigue funcionando? Añade a `Filtro.kt` la corrutina `pantalla` con sus latidos y averigua si la pantalla se congela.

> [!nota] Esta lección en Swift
>
> [El hilo principal: @MainActor](/cursos/swift/concurrencia/el-hilo-principal.html): en Swift, con el actor principal y `@concurrent`.
