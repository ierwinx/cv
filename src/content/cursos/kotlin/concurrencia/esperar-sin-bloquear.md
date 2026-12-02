---
titulo: "Esperar sin bloquear"
resumen: "Por qué una app no puede quedarse quieta mientras espera: el hilo principal, qué pasa cuando se bloquea (el aviso «La aplicación no responde»), la diferencia entre esperar y calcular, y qué significan concurrencia y paralelismo."
minutos: 10
orden: 1
---

Imagina una app que descarga tres fotos de internet. Cada descarga tarda un segundo. Con lo que sabes hasta ahora, la escribirías así (la descarga es **simulada**: `Thread.sleep` detiene el programa un segundo, como si esperara a la red):

```kotlin title="Secuencial.kt"
import kotlin.time.measureTime

fun descargarFoto(numero: Int): String {
    Thread.sleep(1000)
    return "foto$numero.jpg"
}

fun main() {
    val tiempo = measureTime {
        for (numero in 1..3) {
            println("Descargada: ${descargarFoto(numero)}")
        }
    }

    println("Tiempo: ${tiempo.inWholeSeconds} s")
}
```

```salida
Descargada: foto1.jpg
Descargada: foto2.jpg
Descargada: foto3.jpg
Tiempo: 3 s
```

- `Thread.sleep(1000)` detiene el programa 1000 milisegundos, es decir, un segundo.
- `measureTime { … }` mide cuánto tarda en ejecutarse lo que hay entre llaves, y `inWholeSeconds` da los segundos enteros.

Funciona, y en un programa de terminal da igual. En una app, sería un desastre. Vamos a ver por qué.

## El hilo principal

Un **hilo** (*thread*) es una línea de ejecución: una secuencia de instrucciones que el procesador sigue, una detrás de otra. Todos los programas que has escrito hasta ahora tenían uno solo.

En una app, ese hilo se llama **hilo principal** (en Android también *UI thread*), y tiene un trabajo muy importante: **dibujar la pantalla** y responder a la persona. Lo hace 60 o 120 veces por segundo: comprueba si tocaste algo, actualiza lo que cambió y dibuja el siguiente fotograma.

Si pones el código de arriba en el botón "Descargar" de una app, el hilo principal se queda **tres segundos parado** en `Thread.sleep`. Durante ese tiempo no dibuja nada: los botones no responden, las animaciones se paran, no se puede ni hacer scroll. La app parece colgada. Y si el bloqueo llega a **5 segundos**, Android muestra el aviso "La aplicación no responde" (*ANR*, *Application Not Responding*) y ofrece cerrarla.

A esto se le llama **bloquear** el hilo: ocuparlo con algo que no le deja hacer su trabajo.

## Dos tipos de trabajo lento

No todo lo lento es igual:

| Tipo | Qué pasa | Ejemplos |
| --- | --- | --- |
| **Esperar** | El procesador no hace nada: solo espera a que llegue algo de fuera. | Descargar de internet, leer un archivo grande, esperar un temporizador. |
| **Calcular** | El procesador trabaja sin parar. | Aplicar un filtro a una foto, comprimir un archivo, ordenar millones de datos. |

Esperar bloqueando es un desperdicio: el hilo está parado sin hacer nada útil, cuando podría seguir dibujando la pantalla. Calcular en el hilo principal también es un problema: el hilo sí trabaja, pero en otra cosa. En este módulo aprenderás a resolver los dos casos.

## Concurrencia y paralelismo

Piensa en una persona que cocina. Pone el agua a hervir, y **mientras** hierve, corta las verduras. No espera mirando la olla: aprovecha la espera para hacer otra cosa. Eso es **concurrencia**: ocuparse de varias tareas en el mismo periodo de tiempo, alternando entre ellas.

Si en la cocina hay **dos** personas, una corta verduras mientras la otra prepara la salsa, de verdad al mismo tiempo. Eso es **paralelismo**: varias tareas ejecutándose en el mismo instante. Los procesadores actuales tienen varios **núcleos**, y cada uno puede trabajar en paralelo con los demás.

- Para **esperar** sin bloquear basta la concurrencia: mientras llega la respuesta del servidor, el hilo sigue dibujando la pantalla.
- Para **calcular** más rápido hace falta paralelismo: repartir el trabajo entre varios núcleos.

Lo bueno de las corrutinas es que no tienes que gestionar hilos a mano. Tú describes qué puede esperar y qué puede hacerse a la vez, y la biblioteca reparte el trabajo entre los hilos disponibles.

> [!aviso] En tutoriales antiguos
>
> Verás `AsyncTask` en tutoriales de Android viejos: está **obsoleto** (*deprecated*) desde Android 11 y no debes usarlo. También verás hilos creados a mano (`Thread { … }.start()`) y *callbacks* anidados. Siguen funcionando, pero el código moderno de Android usa corrutinas, que es lo que aprenderás aquí.

> [!resumen] En resumen
>
> Un hilo es una línea de ejecución. En una app, el hilo principal dibuja la pantalla y responde a la persona; si lo **bloqueas** con algo lento, la app se congela, y a los 5 segundos Android avisa de que no responde. El trabajo lento puede ser **esperar** (red, archivos) o **calcular** (procesar datos). Concurrencia es ocuparse de varias tareas alternando entre ellas; paralelismo es ejecutarlas a la vez en varios núcleos. Las corrutinas gestionan los hilos por ti.

> [!ejercicio] Practica
>
> 1. Ejecuta `Secuencial.kt` y comprueba que tarda tres segundos.
> 2. Cambia el bucle para descargar cinco fotos. ¿Cuánto tarda ahora? ¿Cuánto tardaría con cien?
> 3. Clasifica estas tareas como **esperar** o **calcular**: buscar el clima en un servidor, convertir un vídeo, leer los contactos del teléfono, calcular los primeros mil números primos, esperar 5 segundos antes de mostrar un aviso.
> 4. Piensa en una app que uses a diario y en algo de ella que tarde. ¿Qué hace la app mientras tanto? ¿Puedes seguir usándola?

> [!nota] Esta lección en Swift
>
> [Esperar sin bloquear](/cursos/swift/concurrencia/esperar-sin-bloquear.html): el mismo problema en Swift y las apps de Apple.
