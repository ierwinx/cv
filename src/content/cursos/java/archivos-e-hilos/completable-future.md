---
titulo: "Combinar tareas con CompletableFuture"
resumen: "Encadena pasos asíncronos con `supplyAsync`, `thenApply` y `thenCombine`, espera varias tareas con `allOf`, recupérate de errores con `exceptionally` y pon un límite de tiempo con `orTimeout` y `completeOnTimeout`."
minutos: 18
orden: 8
---

Con `Future` y `get()` lanzas tareas y esperas sus resultados. Pero muchas veces el trabajo tiene **pasos**: consultar los datos del alumno y sus calificaciones al mismo tiempo, juntar las dos cosas, calcular el promedio y, si algo falla, usar un valor de respaldo. Con `Future` tendrías que esperar a mano en cada paso. **`CompletableFuture`** te deja describir la cadena completa y que se ejecute sola.

## Lanzar y transformar

```java title="Cadena.java"
ExecutorService ejecutor = Executors.newVirtualThreadPerTaskExecutor();

List<Double> calificacionesDe(String matricula) {
    dormir(300);
    return List.of(9.5, 8.0, 9.0);
}

void dormir(long ms) {
    try {
        Thread.sleep(ms);
    } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
    }
}

void main() {
    CompletableFuture<String> resultado = CompletableFuture
            .supplyAsync(() -> calificacionesDe("A-001"), ejecutor)
            .thenApply(lista -> lista.stream().mapToDouble(Double::doubleValue).average().orElse(0))
            .thenApply(promedio -> "Promedio de A-001: %.2f".formatted(promedio));

    IO.println("La tarea ya está en marcha…");
    IO.println(resultado.join());
    ejecutor.close();
}
```

```salida
La tarea ya está en marcha…
Promedio de A-001: 8.83
```

- `CompletableFuture.supplyAsync(tarea, ejecutor)` lanza la tarea en el ejecutor (aquí, hilos virtuales) y devuelve al instante un `CompletableFuture`.
- `thenApply(función)` dice qué hacer con el resultado **cuando esté listo**: cada `thenApply` es un paso más de la cadena, como el `map` de los *streams*.
- `join()` espera el resultado final. Es como `get()`, pero no obliga a atrapar excepciones verificadas (si algo falló, lanza una `CompletionException`).
- Mientras la tarea corre, `main` sigue: por eso "La tarea ya está en marcha…" sale primero.

> [!nota] Siempre pasa el ejecutor
>
> Si no le das un ejecutor, `supplyAsync` usa un grupo de hilos compartido por todo el programa, pensado para cálculos y no para esperas. Para tareas que esperan (red, disco, base de datos), pásale siempre un ejecutor de hilos virtuales, como en el ejemplo.

## Dos tareas a la vez y juntar

El caso típico: dos consultas independientes que pueden correr **en paralelo**, y un paso que necesita las dos:

```java title="Combinar.java"
ExecutorService ejecutor = Executors.newVirtualThreadPerTaskExecutor();

record Alumno(String matricula, String nombre) {}

Alumno alumno(String matricula) {
    dormir(1000);
    return new Alumno(matricula, "Ana Pérez");
}

List<Double> calificaciones(String matricula) {
    dormir(1000);
    return List.of(9.5, 9.0, 10.0);
}

void dormir(long ms) {
    try {
        Thread.sleep(ms);
    } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
    }
}

void main() {
    long inicio = System.nanoTime();

    var datos = CompletableFuture.supplyAsync(() -> alumno("A-001"), ejecutor);
    var notas = CompletableFuture.supplyAsync(() -> calificaciones("A-001"), ejecutor);

    String boleta = datos.thenCombine(notas, (a, lista) -> {
        double promedio = lista.stream().mapToDouble(Double::doubleValue).average().orElse(0);
        return "%s %s · promedio %.2f".formatted(a.matricula(), a.nombre(), promedio);
    }).join();

    IO.println(boleta);
    long ms = Duration.ofNanos(System.nanoTime() - inicio).toMillis();
    IO.println("¿Tardó 1 segundo y no 2? " + (ms < 1900));
    ejecutor.close();
}
```

```salida
A-001 Ana Pérez · promedio 9.50
¿Tardó 1 segundo y no 2? true
```

`thenCombine(otro, función)` espera a que **las dos** terminen y las junta. Como las consultas corrieron al mismo tiempo, todo tardó lo que la más lenta.

## Muchas tareas: `allOf`

Para esperar una lista de tareas, `CompletableFuture.allOf(...)` da un futuro que termina cuando terminan **todas**:

```java title="Todas.java"
ExecutorService ejecutor = Executors.newVirtualThreadPerTaskExecutor();

Map<String, Double> promedios = Map.of(
        "1.º A", 8.4, "2.º B", 7.9, "3.º C", 9.1, "4.º A", 8.0, "5.º B", 7.5, "6.º C", 8.8);

double promedioDe(String grupo) {
    try {
        Thread.sleep(500);
    } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
    }
    return promedios.get(grupo);
}

void main() {
    List<String> grupos = List.of("1.º A", "2.º B", "3.º C", "4.º A", "5.º B", "6.º C");

    List<CompletableFuture<String>> tareas = grupos.stream()
            .map(g -> CompletableFuture.supplyAsync(() -> g + ": " + promedioDe(g), ejecutor))
            .toList();

    CompletableFuture.allOf(tareas.toArray(CompletableFuture[]::new)).join();

    tareas.forEach(t -> IO.println(t.join()));
    ejecutor.close();
}
```

```salida
1.º A: 8.4
2.º B: 7.9
3.º C: 9.1
4.º A: 8.0
5.º B: 7.5
6.º C: 8.8
```

`allOf` recibe un arreglo (por eso `toArray(CompletableFuture[]::new)`) y no devuelve los resultados: después del `join`, cada `t.join()` ya los tiene listos sin esperar. Su hermano `anyOf` termina con **la primera** que acabe.

## Cuando algo falla

Si un paso lanza una excepción, los pasos siguientes se saltan y el error llega hasta el final. Con **`exceptionally`** das un valor de respaldo:

```java title="Errores.java"
ExecutorService ejecutor = Executors.newVirtualThreadPerTaskExecutor();

double promedioDe(String matricula) {
    if (matricula.equals("A-999")) {
        throw new IllegalArgumentException("no existe la matrícula " + matricula);
    }
    return 8.7;
}

void main() {
    for (String matricula : List.of("A-001", "A-999")) {
        String texto = CompletableFuture
                .supplyAsync(() -> promedioDe(matricula), ejecutor)
                .thenApply(p -> matricula + ": " + p)
                .exceptionally(error -> matricula + ": sin datos (" + error.getCause().getMessage() + ")")
                .join();
        IO.println(texto);
    }
    ejecutor.close();
}
```

```salida
A-001: 8.7
A-999: sin datos (no existe la matrícula A-999)
```

`exceptionally` solo se ejecuta si hubo un error, y recibe la excepción envuelta en una `CompletionException`: la original está en `getCause()`. Si necesitas hacer algo en los dos casos (éxito o error), está `handle((resultado, error) -> …)`.

## Límites de tiempo

Un servicio que no responde no debería colgar tu programa para siempre:

```java title="Tiempo.java"
ExecutorService ejecutor = Executors.newVirtualThreadPerTaskExecutor();

String servicioLento() {
    try {
        Thread.sleep(5000);
    } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
    }
    return "datos";
}

void main() {
    String conRespaldo = CompletableFuture
            .supplyAsync(this::servicioLento, ejecutor)
            .completeOnTimeout("datos guardados de ayer", 1, TimeUnit.SECONDS)
            .join();
    IO.println(conRespaldo);

    try {
        CompletableFuture.supplyAsync(this::servicioLento, ejecutor)
                .orTimeout(1, TimeUnit.SECONDS)
                .join();
    } catch (CompletionException e) {
        IO.println("Falló: " + e.getCause().getClass().getSimpleName());
    }
    ejecutor.shutdownNow();
}
```

```salida
datos guardados de ayer
Falló: TimeoutException
```

- `completeOnTimeout(valor, tiempo, unidad)`: si no terminó a tiempo, usa ese valor.
- `orTimeout(tiempo, unidad)`: si no terminó a tiempo, falla con `TimeoutException`.
- Al final, `shutdownNow()` interrumpe las tareas que siguen esperando, en lugar de esperar los cinco segundos como haría `close()`.

> [!consejo] ¿Cuándo usar cada cosa?
>
> Para tareas independientes de las que solo quieres los resultados, un `ExecutorService` con `submit` o `invokeAll` es lo más simple. Cuando hay **pasos** que dependen unos de otros, combinaciones o respaldos ante errores, `CompletableFuture` lo expresa mejor. Y con hilos virtuales, muchas veces lo más claro es escribir el código **secuencial** de siempre dentro de un hilo virtual por petición: así es como trabajará tu servidor de Spring.

> [!resumen] En resumen
>
> `CompletableFuture.supplyAsync(tarea, ejecutor)` lanza una tarea; `thenApply` agrega pasos; `thenCombine` junta dos tareas que corren en paralelo; `allOf` espera una lista; `join` da el resultado. `exceptionally` y `handle` manejan los errores (la causa real está en `getCause()`), y `orTimeout`/`completeOnTimeout` ponen límites de tiempo. Pasa siempre un ejecutor de hilos virtuales para tareas que esperan.

> [!ejercicio] Practica
>
> 1. En `Combinar.java`, agrega una tercera consulta (la asistencia del alumno, que tarda un segundo) y combínala también. ¿Cuánto tarda en total?
> 2. Haz que en `Todas.java` uno de los grupos lance una excepción y usa `exceptionally` para que el reporte diga "sin datos" en ese grupo, sin detener a los demás.
> 3. Usa `anyOf` con dos "servidores" que tardan 300 ms y 800 ms y muestra cuál respondió primero.
> 4. En `Tiempo.java`, cambia `shutdownNow()` por `close()` y mide cuánto tarda el programa en terminar. ¿Por qué?
