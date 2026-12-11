---
titulo: "Streams"
resumen: "Procesa colecciones en una cadena de pasos: `filter`, `map`, `sorted`, `distinct`, `limit` y `toList`; operaciones finales como `count`, `anyMatch` y `findFirst`; *streams* de números con `mapToDouble`, `sum` y `average`, y cómo leer una cadena larga."
minutos: 18
orden: 4
---

Casi todos los bucles que has escrito siguen el mismo esquema: recorrer una colección, **quedarte** con algunos elementos, **transformarlos** y **juntar** el resultado (en una lista, una suma, un conteo). Los ***streams*** expresan ese esquema directamente, como una cadena de pasos.

## Del bucle al *stream*

"Los nombres de los alumnos aprobados, en mayúsculas y en orden alfabético." Con un bucle:

```java
List<String> resultado = new ArrayList<>();
for (Alumno a : grupo) {
    if (a.promedio() >= 6) {
        resultado.add(a.nombre().toUpperCase());
    }
}
Collections.sort(resultado);
```

Con un *stream*:

```java title="PrimerStream.java"
record Alumno(String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> grupo = List.of(
        new Alumno("Sofía", "3B", 8.5),
        new Alumno("Luis", "1A", 5.8),
        new Alumno("Ana", "3B", 9.2),
        new Alumno("Beto", "1A", 7.1));

    List<String> aprobados = grupo.stream()
            .filter(a -> a.promedio() >= 6)
            .map(a -> a.nombre().toUpperCase())
            .sorted()
            .toList();

    IO.println(aprobados);
}
```

```salida
[ANA, BETO, SOFÍA]
```

Se lee de arriba abajo, como una receta: **toma** el grupo, **quédate** con los de promedio ≥ 6, **convierte** cada uno en su nombre en mayúsculas, **ordena** y **haz una lista**.

## Cómo funciona un *stream*

Un *stream* es un **flujo de elementos** que pasan por una tubería de operaciones. Tiene tres partes:

1. **El origen**: `lista.stream()` (también `set.stream()`, `Arrays.stream(arreglo)`, `Stream.of(…)`).
2. **Operaciones intermedias**: cada una recibe el flujo y devuelve otro flujo. Se pueden encadenar tantas como quieras.
3. **Una operación final**: produce el resultado (una lista, un número, un `boolean`…) y cierra el *stream*.

```texto
grupo.stream()  →  filter(aprobado)  →  map(nombre)  →  sorted()  →  toList()
   origen             intermedia         intermedia     intermedia     final
```

Dos cosas importantes:

- **El *stream* no cambia la lista original.** `grupo` sigue intacta; el resultado es una lista nueva (e inmutable).
- **Nada se ejecuta hasta la operación final.** Las intermedias solo describen el plan. Sin la final, no pasa nada.

## Operaciones intermedias

| Operación | Qué hace |
| --- | --- |
| `filter(condición)` | Deja pasar solo los que cumplen la condición (`Predicate`). |
| `map(función)` | Transforma cada elemento en otro (`Function`). Puede cambiar el tipo. |
| `sorted()` / `sorted(comparador)` | Ordena por el orden natural / por un `Comparator`. |
| `distinct()` | Quita repetidos (usa `equals`). |
| `limit(n)` / `skip(n)` | Se queda con los `n` primeros / se salta los `n` primeros. |
| `peek(acción)` | Mira cada elemento al pasar, sin cambiarlo (útil para depurar). |

```java title="Intermedias.java"
record Alumno(String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> grupo = List.of(
        new Alumno("Sofía", "3B", 8.5),
        new Alumno("Luis", "1A", 5.8),
        new Alumno("Ana", "3B", 9.2),
        new Alumno("Beto", "1A", 7.1),
        new Alumno("Caro", "2A", 9.6));

    List<String> top3 = grupo.stream()
            .sorted(Comparator.comparingDouble(Alumno::promedio).reversed())
            .limit(3)
            .map(Alumno::nombre)
            .toList();
    IO.println("Cuadro de honor: " + top3);

    List<String> grupos = grupo.stream()
            .map(Alumno::grupo)
            .distinct()
            .sorted()
            .toList();
    IO.println("Grupos: " + grupos);
}
```

```salida
Cuadro de honor: [Caro, Ana, Sofía]
Grupos: [1A, 2A, 3B]
```

## Operaciones finales

```java title="Finales.java"
record Alumno(String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> grupo = List.of(
        new Alumno("Sofía", "3B", 8.5),
        new Alumno("Luis", "1A", 5.8),
        new Alumno("Ana", "3B", 9.2));

    long reprobados = grupo.stream().filter(a -> a.promedio() < 6).count();
    boolean hayExcelentes = grupo.stream().anyMatch(a -> a.promedio() >= 9);
    boolean todosAprobados = grupo.stream().allMatch(a -> a.promedio() >= 6);
    boolean ningunoDel2A = grupo.stream().noneMatch(a -> a.grupo().equals("2A"));

    IO.println(reprobados + " " + hayExcelentes + " " + todosAprobados + " " + ningunoDel2A);

    grupo.stream()
            .filter(a -> a.grupo().equals("3B"))
            .findFirst()
            .ifPresent(a -> IO.println("Primera del 3B: " + a.nombre()));
}
```

```salida
1 true false true
Primera del 3B: Sofía
```

| Operación | Devuelve |
| --- | --- |
| `toList()` | Una lista inmutable con los elementos. |
| `count()` | Cuántos elementos llegaron (un `long`). |
| `anyMatch`, `allMatch`, `noneMatch` | ¿Alguno / todos / ninguno cumple la condición? |
| `findFirst()` | El primero, **si hay alguno**: un `Optional`. |
| `min(comp)`, `max(comp)` | El menor o mayor, también como `Optional`. |
| `forEach(acción)` | Hace algo con cada uno. |
| `collect(…)` | Lo junta de formas más elaboradas: lo verás en la próxima lección. |

`findFirst()` puede no encontrar nada (si nadie es del 3B). Por eso no devuelve un `Alumno`, sino un **`Optional<Alumno>`**, una caja que puede estar vacía. `ifPresent` ejecuta la lambda solo si hay algo dentro. `Optional` tiene su propia lección dentro de dos.

## *Streams* de números

Para sumar o promediar, convierte el *stream* en uno de números con **`mapToInt`**, **`mapToLong`** o **`mapToDouble`**. Esos *streams* tienen operaciones matemáticas:

```java title="Numeros.java"
record Calificacion(String materia, double valor) {}

void main() {
    List<Calificacion> boleta = List.of(
        new Calificacion("Matemáticas", 9.5),
        new Calificacion("Español", 8.0),
        new Calificacion("Historia", 7.5));

    double suma = boleta.stream().mapToDouble(Calificacion::valor).sum();
    double promedio = boleta.stream().mapToDouble(Calificacion::valor).average().orElse(0);
    double mejor = boleta.stream().mapToDouble(Calificacion::valor).max().orElse(0);

    IO.println(suma + " " + promedio + " " + mejor);

    DoubleSummaryStatistics stats = boleta.stream().mapToDouble(Calificacion::valor).summaryStatistics();
    IO.println("min %.1f, max %.1f, promedio %.2f, de %d".formatted(
        stats.getMin(), stats.getMax(), stats.getAverage(), stats.getCount()));

    IO.println(IntStream.rangeClosed(1, 5).map(n -> n * n).boxed().toList());
}
```

```salida
25.0 8.333333333333334 9.5
min 7.5, max 9.5, promedio 8.33, de 3
[1, 4, 9, 16, 25]
```

- `average()` y `max()` pueden no tener resultado (si el *stream* está vacío); `orElse(0)` da un valor por si acaso.
- `summaryStatistics()` calcula todo de una pasada.
- **`IntStream.rangeClosed(1, 5)`** genera los números del 1 al 5: un sustituto del `for` clásico. `boxed()` los convierte en `Integer` para poder hacer una lista.

> [!aviso] Un *stream* se usa una sola vez
>
> Después de la operación final, el *stream* está cerrado. Si necesitas otro resultado, crea otro *stream* desde la colección, como en el ejemplo de arriba.

## ¿Bucle o *stream*?

Los *streams* son ideales para **consultas sobre datos**: filtrar, transformar, resumir. Un bucle normal sigue siendo mejor cuando hay mucha lógica con `if` anidados, cuando necesitas salir a mitad (`break`) o cuando modificas varias cosas a la vez. Usa el que se lea mejor; con la práctica lo notarás enseguida.

> [!resumen] En resumen
>
> Un *stream* procesa una colección en tres partes: origen (`lista.stream()`), operaciones intermedias (`filter`, `map`, `sorted`, `distinct`, `limit`) y una final (`toList`, `count`, `anyMatch`, `findFirst`, `forEach`). No modifica el origen, no hace nada hasta la operación final y se usa una vez. `mapToDouble` (y compañía) da *streams* de números con `sum`, `average`, `max` y `summaryStatistics`.

> [!ejercicio] Practica
>
> 1. De una lista de palabras, obtén las que tienen más de 5 letras, en minúsculas, sin repetir y ordenadas.
> 2. Calcula el promedio de las calificaciones aprobatorias de una lista de `Double`.
> 3. Obtén el nombre del alumno con el promedio más bajo usando `min(Comparator…)`.
> 4. Con `IntStream.rangeClosed`, suma los múltiplos de 3 o de 5 menores que 1000.
