---
titulo: "Hilos virtuales: hacer varias cosas a la vez"
resumen: "Qué es un hilo y por qué un servidor necesita muchos. Crea hilos con `Thread.ofVirtual()`, espéralos con `join`, lanza diez mil tareas con `Executors.newVirtualThreadPerTaskExecutor()` y recoge sus resultados con `Future`."
minutos: 20
orden: 6
---

Hasta ahora, tus programas hacían **una cosa a la vez**: cada línea esperaba a que terminara la anterior. Eso está bien para calcular un promedio, pero piensa en un servidor web: si mientras atiende a una maestra que descarga una boleta (y el servidor espera a la base de datos) nadie más pudiera entrar, el sistema sería inservible.

La solución es la **concurrencia**: que el programa tenga varias tareas en marcha al mismo tiempo. En Java, cada tarea en marcha corre en un **hilo** (*thread*).

## Qué es un hilo

Un hilo es una línea de ejecución dentro de tu programa. Todo programa empieza con uno, el hilo **main**, que ejecuta tu `main`. Puedes crear más, y cada uno avanza por su cuenta, compartiendo la memoria del programa.

```java title="DosHilos.java"
void main() throws InterruptedException {
    Thread hilo = Thread.ofVirtual().start(() -> {
        IO.println("Hola desde otro hilo");
    });

    hilo.join();
    IO.println("El hilo terminó; sigue main");
}
```

```salida
Hola desde otro hilo
El hilo terminó; sigue main
```

- `Thread.ofVirtual().start(tarea)` crea un hilo **virtual** y lo pone a correr la tarea (una lambda sin parámetros, un `Runnable`).
- `hilo.join()` hace que `main` **espere** a que ese hilo termine. Sin el `join`, `main` podría terminar antes y el programa acabaría sin que el otro hilo imprima nada.
- `join` (y `Thread.sleep`) pueden lanzar `InterruptedException`, que se lanza si alguien le pide al hilo que se detenga mientras espera. Por eso el `throws`.

## Esperar sin desperdiciar

La gracia de los hilos aparece cuando las tareas **esperan**: a la red, al disco, a la base de datos. Simulemos tres consultas que tardan un segundo cada una, con `Thread.sleep`:

```java title="Secuencial.java"
String consultar(String grupo) throws InterruptedException {
    Thread.sleep(Duration.ofSeconds(1));
    return "Calificaciones de " + grupo;
}

void main() throws InterruptedException {
    long inicio = System.nanoTime();

    for (String grupo : List.of("1.º A", "2.º B", "3.º C")) {
        IO.println(consultar(grupo));
    }

    long ms = Duration.ofNanos(System.nanoTime() - inicio).toMillis();
    IO.println("¿Tardó unos 3 segundos? " + (ms >= 3000 && ms < 4000));
}
```

```salida
Calificaciones de 1.º A
Calificaciones de 2.º B
Calificaciones de 3.º C
¿Tardó unos 3 segundos? true
```

Tres segundos, uno tras otro. Ahora, cada consulta en su propio hilo:

```java title="Concurrente.java"
String consultar(String grupo) throws InterruptedException {
    Thread.sleep(Duration.ofSeconds(1));
    return "Calificaciones de " + grupo;
}

void main() throws InterruptedException {
    long inicio = System.nanoTime();

    List<Thread> hilos = new ArrayList<>();
    for (String grupo : List.of("1.º A", "2.º B", "3.º C")) {
        hilos.add(Thread.ofVirtual().start(() -> {
            try {
                IO.println(consultar(grupo));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }));
    }
    for (Thread hilo : hilos) {
        hilo.join();
    }

    long ms = Duration.ofNanos(System.nanoTime() - inicio).toMillis();
    IO.println("¿Tardó solo 1 segundo? " + (ms < 2000));
}
```

```salida varia
Calificaciones de 2.º B
Calificaciones de 1.º A
Calificaciones de 3.º C
¿Tardó solo 1 segundo? true
```

Las tres esperas ocurrieron **al mismo tiempo**, así que todo tardó un segundo. Observa también que el **orden** de las líneas puede cambiar de una ejecución a otra: los hilos avanzan por su cuenta y nadie garantiza cuál termina primero. Es la primera regla de la concurrencia: **no supongas un orden**.

> [!nota] `catch` dentro de la lambda
>
> El `Runnable` que recibe `start` no puede lanzar excepciones verificadas, así que el `InterruptedException` de `consultar` se atrapa adentro. `Thread.currentThread().interrupt()` vuelve a marcar el hilo como interrumpido, para que quien lo maneje se entere. Es la forma correcta de atrapar `InterruptedException` cuando no puedes relanzarla.

## Virtuales y de plataforma

Java tiene dos tipos de hilos:

- **De plataforma** (`Thread.ofPlatform()`, o el viejo `new Thread(...)`): cada uno es un hilo del sistema operativo. Son caros: cada uno reserva su propia memoria, y una computadora aguanta unos pocos miles.
- **Virtuales** (`Thread.ofVirtual()`, desde Java 21): los maneja la JVM. Son baratísimos: puedes tener **millones**. Cuando un hilo virtual espera (un `sleep`, una consulta a la red), la JVM lo aparta y usa el hilo de plataforma que lo llevaba para correr otro.

```java title="DiezMil.java"
void main() throws InterruptedException {
    long inicio = System.nanoTime();

    List<Thread> hilos = new ArrayList<>();
    for (int i = 0; i < 10_000; i++) {
        hilos.add(Thread.ofVirtual().start(() -> {
            try {
                Thread.sleep(Duration.ofSeconds(1));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }));
    }
    for (Thread hilo : hilos) {
        hilo.join();
    }

    long ms = Duration.ofNanos(System.nanoTime() - inicio).toMillis();
    IO.println("10 000 tareas de 1 segundo. ¿Tardaron menos de 3 segundos? " + (ms < 3000));
}
```

```salida
10 000 tareas de 1 segundo. ¿Tardaron menos de 3 segundos? true
```

Diez mil tareas que esperan un segundo cada una, y todo termina en poco más de un segundo. Con hilos de plataforma, crear diez mil sería lento y pesado (y con cien mil, la computadora podría negarse).

Por eso los hilos virtuales cambiaron la forma de escribir servidores en Java: cada petición puede tener su propio hilo, y el código se escribe de forma normal, línea tras línea, aunque espere a la base de datos. Spring Boot los usa con una línea de configuración (`spring.threads.virtual.enabled=true`).

> [!consejo] ¿Cuándo ayudan?
>
> Los hilos virtuales brillan con tareas que **esperan** (red, disco, base de datos): casi todo en una aplicación web. Para tareas que solo **calculan** sin parar (procesar una imagen enorme), el límite es el número de núcleos de tu procesador, y más hilos no las hacen más rápidas.

## *Executors*: tareas en lugar de hilos

Crear, guardar y esperar hilos a mano es repetitivo. Un **`ExecutorService`** se encarga: tú le das **tareas** y él las ejecuta. Con `Executors.newVirtualThreadPerTaskExecutor()`, cada tarea corre en su propio hilo virtual:

```java title="Ejecutor.java"
double promedioDelGrupo(String grupo) throws InterruptedException {
    Thread.sleep(Duration.ofMillis(500));
    return switch (grupo) {
        case "1.º A" -> 8.4;
        case "2.º B" -> 7.9;
        default -> 9.1;
    };
}

void main() throws Exception {
    List<String> grupos = List.of("1.º A", "2.º B", "3.º C");
    Map<String, Future<Double>> pendientes = new LinkedHashMap<>();

    try (ExecutorService ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
        for (String grupo : grupos) {
            pendientes.put(grupo, ejecutor.submit(() -> promedioDelGrupo(grupo)));
        }

        for (var entrada : pendientes.entrySet()) {
            IO.println(entrada.getKey() + ": " + entrada.getValue().get());
        }
    }
}
```

```salida
1.º A: 8.4
2.º B: 7.9
3.º C: 9.1
```

- `ejecutor.submit(tarea)` lanza la tarea y devuelve **al instante** un `Future<Double>`: la promesa de un resultado que todavía no está.
- `future.get()` **espera** a que el resultado esté listo y lo devuelve. Si la tarea lanzó una excepción, `get` lanza una `ExecutionException` que la envuelve.
- El `ExecutorService` va en un `try`-con-recursos: al cerrarse, **espera** a que terminen todas las tareas. Así ninguna queda colgando.
- Aquí la tarea es un `Callable`: como un `Runnable`, pero devuelve un valor **y sí puede lanzar excepciones**, por eso no hizo falta el `try`/`catch` adentro.

Esta vez el orden de la salida sí es fijo, porque se recorren los `Future` en el orden del mapa: las tareas corren a la vez, pero los resultados se **leen** en el orden que tú decides.

> [!aviso] En preparación: concurrencia estructurada
>
> Java está preparando una forma todavía más ordenada de lanzar tareas relacionadas y esperarlas juntas, `StructuredTaskScope`. En Java 27 sigue siendo una función *en vista previa* (*preview*), que hay que activar con una opción especial y que puede cambiar, así que este curso no la usa. Cuando sea definitiva, será una mejora natural de lo que aprendes aquí.

> [!resumen] En resumen
>
> Un hilo es una línea de ejecución; `main` es el primero. `Thread.ofVirtual().start(tarea)` crea un hilo virtual y `join` lo espera. Los hilos virtuales son baratísimos y perfectos para tareas que esperan: miles de esperas simultáneas tardan lo que una. Un `ExecutorService` de `newVirtualThreadPerTaskExecutor()` ejecuta tareas; `submit` devuelve un `Future` y `get` espera su resultado. Con hilos, el orden en que terminan las cosas no está garantizado.

> [!ejercicio] Practica
>
> 1. Ejecuta `Concurrente.java` varias veces y observa cómo cambia el orden.
> 2. Cambia `DiezMil.java` a `100_000` hilos virtuales. ¿Cuánto tarda? Luego prueba con `Thread.ofPlatform()` y 10 000 hilos, y compara.
> 3. En `Ejecutor.java`, haz que la tarea del grupo `2.º B` lance una `IllegalStateException`. Atrapa la `ExecutionException` en el `get` y muestra `getCause().getMessage()`.
> 4. Usa `ejecutor.invokeAll(lista de tareas)` para lanzar las tres consultas y recibir la lista de `Future` en un solo paso.
