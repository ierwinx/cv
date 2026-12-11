---
titulo: "Datos compartidos entre hilos"
resumen: "Mira con tus propios ojos una condición de carrera (un contador que pierde cuentas) y corrígela de tres formas: `AtomicInteger`, `synchronized` y `ConcurrentHashMap`. Y la mejor defensa: no compartir, o compartir solo datos inmutables."
minutos: 18
orden: 7
---

Los hilos comparten la memoria del programa: todos pueden leer y modificar los mismos objetos. Eso es útil, y también la fuente de los errores más traicioneros de la programación, porque **no aparecen siempre**: el programa funciona bien cien veces y falla la ciento una.

## Una condición de carrera

Mil hilos, cada uno suma cien al mismo contador. El resultado debería ser cien mil:

```java title="Carrera.java"
int contador = 0;

void main() {
    try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
        for (int i = 0; i < 1_000; i++) {
            ejecutor.submit(() -> {
                for (int j = 0; j < 100; j++) {
                    contador++;
                }
            });
        }
    }
    IO.println("Esperado: 100000. Obtenido: " + contador);
}
```

```salida varia
Esperado: 100000. Obtenido: 97483
```

¡Se perdieron cuentas! (Ejecútalo varias veces: el número cambia, y alguna vez hasta puede salir bien.) El problema es que `contador++` **parece** una sola operación, pero son tres:

1. Leer el valor de `contador` (digamos, 500).
2. Sumarle uno (501).
3. Guardar el resultado.

Si dos hilos leen 500 al mismo tiempo, los dos guardan 501: una suma se perdió. A esto se le llama **condición de carrera** (*race condition*): el resultado depende de qué hilo llega primero.

> [!error] El peor tipo de error
>
> Las condiciones de carrera no dan error ni excepción: dan **resultados incorrectos**, a veces. En tu computadora puede que nunca fallen, y en el servidor, con mucha gente a la vez, fallen todos los días. Por eso hay que prevenirlas al escribir el código, no esperar a verlas.

## Solución 1: tipos atómicos

Para contadores y valores sueltos, `java.util.concurrent.atomic` tiene versiones **atómicas**: sus operaciones ocurren completas, sin que otro hilo pueda meterse a la mitad.

```java title="Atomico.java"
AtomicInteger contador = new AtomicInteger();

void main() {
    try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
        for (int i = 0; i < 1_000; i++) {
            ejecutor.submit(() -> {
                for (int j = 0; j < 100; j++) {
                    contador.incrementAndGet();
                }
            });
        }
    }
    IO.println("Esperado: 100000. Obtenido: " + contador.get());
}
```

```salida
Esperado: 100000. Obtenido: 100000
```

`incrementAndGet()` hace las tres operaciones de un solo golpe. También están `addAndGet(n)`, `get()`, `set(valor)` y los tipos `AtomicLong` y `AtomicBoolean`.

## Solución 2: `synchronized`

Cuando hay que actualizar **varias cosas juntas** (no basta un atómico), se protege el bloque entero con **`synchronized`**: solo un hilo a la vez puede estar dentro de un bloque sincronizado sobre el mismo objeto. Los demás esperan su turno.

```java title="Sincronizado.java"
class Estadisticas {
    private int cuantas = 0;
    private double suma = 0;

    synchronized void registrar(double calificacion) {
        cuantas++;
        suma += calificacion;
    }

    synchronized double promedio() {
        return cuantas == 0 ? 0 : suma / cuantas;
    }

    synchronized int cuantas() {
        return cuantas;
    }
}

void main() {
    var estadisticas = new Estadisticas();
    try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
        for (int i = 0; i < 1_000; i++) {
            double calificacion = (i % 2 == 0) ? 8 : 9;
            ejecutor.submit(() -> estadisticas.registrar(calificacion));
        }
    }
    IO.println("Calificaciones: " + estadisticas.cuantas());
    IO.println("Promedio: " + estadisticas.promedio());
}
```

```salida
Calificaciones: 1000
Promedio: 8.5
```

Un método `synchronized` es un bloque sincronizado sobre el propio objeto (`this`). Así, `cuantas` y `suma` siempre cambian juntos: ningún hilo puede ver uno actualizado y el otro no. Observa que también la **lectura** es `synchronized`: leer mientras otro escribe también es una carrera.

> [!consejo] Lo menos posible dentro
>
> Mientras un hilo está dentro de un bloque `synchronized`, los demás esperan. Mete ahí solo lo indispensable (actualizar los datos compartidos), nunca algo lento como leer un archivo o consultar la red.

## Solución 3: colecciones concurrentes

Las colecciones normales (`ArrayList`, `HashMap`) **no** están hechas para que varios hilos las modifiquen a la vez: pueden perder datos o lanzar excepciones raras. Para eso existen las colecciones de `java.util.concurrent`, como **`ConcurrentHashMap`**:

```java title="Concurrente.java"
void main() {
    Map<String, Integer> reprobadosPorMateria = new ConcurrentHashMap<>();
    List<String> materiasReprobadas = List.of("Matemáticas", "Ciencias", "Matemáticas", "Inglés", "Matemáticas", "Ciencias");

    try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
        for (int i = 0; i < 1_000; i++) {
            for (String materia : materiasReprobadas) {
                ejecutor.submit(() -> reprobadosPorMateria.merge(materia, 1, Integer::sum));
            }
        }
    }

    new TreeMap<>(reprobadosPorMateria).forEach((materia, total) -> IO.println(materia + ": " + total));
}
```

```salida
Ciencias: 2000
Inglés: 1000
Matemáticas: 3000
```

`merge(clave, 1, Integer::sum)` hace de forma **atómica** "si no existe, pon 1; si existe, súmale 1". Con un `HashMap` normal, este programa perdería cuentas (o se trabaría). Para listas, existe `CopyOnWriteArrayList` (buena cuando se lee mucho y se escribe poco) y, para filas de tareas entre hilos, las `BlockingQueue`.

## La mejor solución: no compartir

Todas las soluciones anteriores tienen un costo: hay que acordarse de usarlas, y hacen esperar a los hilos. La defensa más fuerte es **evitar** el problema:

- **Datos inmutables.** Un objeto que no cambia nunca se puede compartir con cualquier cantidad de hilos sin peligro. Los *records* con campos inmutables, `String`, `List.of(...)` y `LocalDate` son así. Por eso se recomiendan tanto.
- **Cada hilo con lo suyo.** En lugar de que mil hilos sumen al mismo contador, que cada tarea **devuelva** su resultado y se combinen al final, en un solo hilo:

```java title="SinCompartir.java"
void main() throws Exception {
    List<Future<Integer>> parciales = new ArrayList<>();
    try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
        for (int i = 0; i < 1_000; i++) {
            parciales.add(ejecutor.submit(() -> {
                int suma = 0;
                for (int j = 0; j < 100; j++) {
                    suma++;
                }
                return suma;
            }));
        }
    }

    int total = 0;
    for (Future<Integer> parcial : parciales) {
        total += parcial.get();
    }
    IO.println("Total: " + total);
}
```

```salida
Total: 100000
```

Cada tarea trabaja con su propia variable local (`suma`), que ningún otro hilo ve, y el único lugar donde se juntan los resultados es `main`. No hizo falta ni un atómico ni un `synchronized`.

> [!nota] En una aplicación web
>
> En Spring, cada petición corre en su propio hilo, y los objetos que Spring crea (controladores, servicios) se **comparten** entre todas. Por eso la regla de oro es que esos objetos **no guarden datos de una petición en sus atributos**: todo lo de la petición va en variables locales y parámetros. Lo compartido de verdad (los datos) vive en la base de datos, que sabe manejar la concurrencia.

> [!resumen] En resumen
>
> Cuando varios hilos modifican el mismo dato, se producen condiciones de carrera: resultados incorrectos que aparecen a veces. Se previenen con tipos atómicos (`AtomicInteger.incrementAndGet`), bloques `synchronized` (un hilo a la vez) y colecciones concurrentes (`ConcurrentHashMap.merge`). Mejor aún: comparte solo datos inmutables, y haz que cada tarea devuelva su resultado en lugar de modificar algo común.

> [!ejercicio] Practica
>
> 1. Ejecuta `Carrera.java` cinco veces y anota los resultados.
> 2. Cambia `ConcurrentHashMap` por `HashMap` en `Concurrente.java` y ejecútalo varias veces. ¿Qué pasa?
> 3. Quita el `synchronized` de `registrar` en `Sincronizado.java`. ¿Sigue saliendo bien? Prueba con 100 000 calificaciones.
> 4. Reescribe el conteo de reprobados por materia sin colecciones concurrentes: que cada tarea devuelva un `Map` propio y júntalos al final en `main`.
