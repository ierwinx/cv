---
titulo: "Lanzar corrutinas: launch"
resumen: "Empezar trabajo que se puede suspender desde una función normal con `launch` y un ámbito de corrutinas, esperar a que termine con `join()`, la diferencia entre `launch` y `async`, y por qué la concurrencia estructurada evita trabajo perdido."
minutos: 12
orden: 4
---

En la lección de funciones `suspend` quedó una pregunta abierta: si una función `suspend` solo se puede llamar desde otra función `suspend` o desde una corrutina, ¿cómo se empieza? Cuando alguien pulsa un botón, se ejecuta una función normal, que no puede suspenderse. Hace falta un **puente** entre el mundo normal y el de las corrutinas. Ese puente es **`launch`**.

## `launch`: el puente

`launch`, igual que `async`, lanza una corrutina, y por eso necesita un **ámbito**. Lo nuevo es que no tienes que estar dentro de él para usarlo: una función normal puede **recibir** un ámbito y lanzar corrutinas en él.

```kotlin title="Boton.kt"
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.seconds

suspend fun descargarFoto(numero: Int): String {
    delay(1.seconds)
    return "foto$numero.jpg"
}

fun botonPulsado(ambito: CoroutineScope) {
    println("Botón pulsado")
    ambito.launch {
        val foto = descargarFoto(1)
        println("Descargada: $foto")
    }
    println("La pantalla sigue respondiendo")
}

suspend fun main() {
    coroutineScope {
        botonPulsado(this)
    }
    println("Fin")
}
```

```salida
Botón pulsado
La pantalla sigue respondiendo
Descargada: foto1.jpg
Fin
```

- `botonPulsado` es una función **normal**, sin `suspend`. Recibe un `CoroutineScope` y, con `ambito.launch { … }`, lanza una corrutina en él. Entre las llaves sí puedes llamar a funciones `suspend`.
- `launch` no espera: la función sigue de inmediato a la línea siguiente. Por eso "La pantalla sigue respondiendo" aparece enseguida. En una app, el botón vuelve a estar disponible al instante mientras la descarga sigue.
- Dentro de `coroutineScope { … }`, **`this`** es el propio ámbito. Por eso se lo podemos pasar a `botonPulsado`.
- "Fin" aparece al final, después de la descarga: `coroutineScope` **no termina hasta que terminan todas sus corrutinas**, también las que lanzó otra función en él.

> [!nota] ¿Y en Android?
>
> En una app no crearás los ámbitos a mano: Android te los da. Cada `ViewModel` tiene su `viewModelScope`, y en Jetpack Compose obtienes uno con `rememberCoroutineScope()`. En la acción de un botón escribirás algo como `ambito.launch { guardar() }`. Lo bueno de esos ámbitos es que, cuando la pantalla se cierra, **cancelan solos** todas sus corrutinas. Lo verás en el módulo de Jetpack Compose.

## Esperar una corrutina: `join()`

`launch` devuelve un **`Job`** ("trabajo"): un objeto que representa la corrutina. Con él puedes esperarla con **`join()`**:

```kotlin title="Esperar.kt"
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.time.Duration.Companion.seconds

suspend fun main() {
    coroutineScope {
        val trabajo = launch {
            delay(1.seconds)
            println("Trabajo terminado")
        }
        println("Esperando…")
        trabajo.join()
        println("Ya terminó")
    }
}
```

```salida
Esperando…
Trabajo terminado
Ya terminó
```

`join()` es una función `suspend`: espera sin bloquear a que el trabajo termine.

## `launch` o `async`

Las dos lanzan una corrutina en un ámbito y siguen sin esperar. La diferencia es el resultado:

| | `launch { … }` | `async { … }` |
| --- | --- | --- |
| Para qué | Hacer algo: guardar, enviar, mostrar | Calcular u obtener un valor |
| Devuelve | Un `Job` | Un `Deferred<T>` |
| Para esperar | `join()` | `await()`, que además da el valor |

En la práctica, `launch` es el puente desde código normal ("cuando pulsen el botón, guarda"), y `async`, la forma de hacer varias cosas a la vez dentro de una función `suspend`, como en la lección anterior.

## Concurrencia estructurada

Fíjate en la regla de las corrutinas: **toda corrutina pertenece a un ámbito**, y un ámbito no termina hasta que terminan las suyas. A esto se le llama **concurrencia estructurada**: el trabajo lanzado sigue la forma del código. Lo que empieza dentro de un ámbito, termina dentro de él. Así no queda trabajo suelto gastando batería, ni errores que se pierden sin que nadie se entere.

> [!aviso] Evita `GlobalScope` y `runBlocking`
>
> En tutoriales verás `GlobalScope.launch { … }`: lanza corrutinas que no pertenecen a nadie y que nadie espera ni cancela. Kotlin lo marca como API delicada y pide una confirmación expresa para usarlo; no lo necesitarás. También verás `runBlocking { … }`, que **bloquea** el hilo hasta que terminan sus corrutinas: tiene usos en pruebas, pero en el hilo principal de una app congelaría la pantalla, justo lo que queremos evitar.

> [!nota] Diferencia con Swift
>
> En Swift, el puente es `Task { … }`, que se puede crear en cualquier sitio sin ámbito, pero a cambio vive por su cuenta: es concurrencia **no estructurada**, y nadie la espera salvo que guardes la tarea. En Kotlin, hasta el puente es estructurado, porque siempre hay un ámbito.

> [!resumen] En resumen
>
> `ambito.launch { … }` lanza una corrutina desde cualquier función, también normal, si tienes un ámbito: es el puente hacia el mundo de las corrutinas. No espera; devuelve un `Job`, y `join()` espera a que termine. `launch` es para hacer algo; `async`, para obtener un valor. Toda corrutina pertenece a un ámbito, que no termina hasta que terminan las suyas: concurrencia estructurada. En Android, los ámbitos te los da el sistema (`viewModelScope`, `rememberCoroutineScope()`).

> [!ejercicio] Practica
>
> 1. En `Boton.kt`, llama a `botonPulsado(this)` tres veces seguidas dentro del `coroutineScope`. ¿En qué orden aparecen los mensajes? ¿Cuánto tarda el programa?
> 2. Crea dos corrutinas con `launch` que esperen 1 y 2 segundos y luego impriman algo. Guarda los dos `Job` y espera solo el primero con `join()`. ¿Cuándo aparece "Fin" si lo pones justo después del `join()`, dentro del ámbito?
> 3. Escribe una corrutina con `launch` que calcule la suma de los números del 1 al 1 000 000 y la imprima.
> 4. ¿Qué tipo devuelve `launch`? ¿Y `async { "hola" }`? Compruébalo poniendo el cursor sobre la variable y pulsando <kbd>Ctrl</kbd> + <kbd>Mayús</kbd> + <kbd>P</kbd> (en Mac, <kbd>⌃</kbd> + <kbd>⇧</kbd> + <kbd>P</kbd>) en IntelliJ.

> [!nota] Esta lección en Swift
>
> [Tareas: Task](/cursos/swift/concurrencia/tareas.html): en Swift el puente es `Task { … }`.
