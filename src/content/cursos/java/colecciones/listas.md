---
titulo: "Listas"
resumen: "`List` y `ArrayList`: una colección ordenada que crece sola. Añadir, leer, cambiar y quitar elementos, recorrerla, buscar con `contains` e `indexOf`, listas inmutables con `List.of`, primero y último con `getFirst` y `getLast`."
minutos: 15
orden: 1
---

Un arreglo tiene tamaño fijo. Una **lista** crece y se encoge según la necesites: es la colección que más usarás en Java.

## Crear una lista y añadir elementos

```java title="Lista.java"
void main() {
    List<String> alumnos = new ArrayList<>();
    alumnos.add("Ana");
    alumnos.add("Luis");
    alumnos.add("Sofía");

    IO.println(alumnos);
    IO.println(alumnos.size());
    IO.println(alumnos.get(1));
}
```

```salida
[Ana, Luis, Sofía]
3
Luis
```

- **`List<String>`** es "una lista de textos". El tipo entre `< >` es un genérico, como viste en la última lección de objetos. Para números se usa la clase envoltorio: `List<Integer>`, `List<Double>`.
- **`new ArrayList<>()`** crea una lista vacía. `List` es una **interfaz** (qué sabe hacer una lista) y `ArrayList` es la **clase** que la implementa con un arreglo por dentro que se agranda solo. Declarar la variable como `List` y crearla como `ArrayList` es la costumbre: programar contra la interfaz.
- **`add`** añade al final; **`size()`** dice cuántos hay; **`get(i)`** lee la posición `i`, empezando en 0.
- A diferencia de un arreglo, **una lista se imprime bien** directamente.

## Cambiar y quitar

```java title="Modificar.java"
void main() {
    List<String> materias = new ArrayList<>(List.of("Español", "Historia", "Inglés"));

    materias.set(1, "Geografía");
    materias.add(0, "Matemáticas");
    IO.println(materias);

    materias.remove("Inglés");
    materias.remove(0);
    IO.println(materias);

    IO.println(materias.contains("Español"));
    IO.println(materias.indexOf("Geografía"));
    IO.println(materias.isEmpty());

    materias.clear();
    IO.println(materias + " " + materias.isEmpty());
}
```

```salida
[Matemáticas, Español, Geografía, Inglés]
[Español, Geografía]
true
1
false
[] true
```

| Método | Qué hace |
| --- | --- |
| `add(x)` / `add(i, x)` | Añade al final / en la posición `i`, empujando los demás. |
| `get(i)` / `set(i, x)` | Lee / reemplaza la posición `i`. |
| `remove(x)` / `remove(i)` | Quita el elemento igual a `x` (con `equals`) / el de la posición `i`. |
| `contains(x)` | ¿Hay algún elemento igual a `x`? |
| `indexOf(x)` | Posición del primero igual a `x`, o `-1`. |
| `size()`, `isEmpty()`, `clear()` | Tamaño, si está vacía, vaciarla. |

`contains`, `indexOf` y `remove(x)` usan **`equals`**. Por eso es tan importante que tus clases lo tengan bien escrito (los records ya lo traen).

> [!aviso] `remove` con números
>
> Con una `List<Integer>`, `lista.remove(1)` quita la **posición** 1, no el número 1. Para quitar el valor, escribe `lista.remove(Integer.valueOf(1))`.

## Recorrer una lista

Igual que los arreglos, con el *for-each*:

```java title="Recorrer.java"
record Alumno(String nombre, double promedio) {}

void main() {
    List<Alumno> grupo = new ArrayList<>();
    grupo.add(new Alumno("Ana", 9.2));
    grupo.add(new Alumno("Luis", 5.8));
    grupo.add(new Alumno("Sofía", 8.5));

    double suma = 0;
    for (Alumno a : grupo) {
        suma += a.promedio();
    }
    IO.println("Promedio del grupo: %.2f".formatted(suma / grupo.size()));

    grupo.removeIf(a -> a.promedio() < 6);
    IO.println(grupo);
}
```

```salida
Promedio del grupo: 7.83
[Alumno[nombre=Ana, promedio=9.2], Alumno[nombre=Sofía, promedio=8.5]]
```

¿Y esa flecha en `removeIf(a -> a.promedio() < 6)`? Es una **lambda**: una función pequeña que le pasas a `removeIf` para decirle **cuáles** quitar ("cada `a` cuyo promedio sea menor que 6"). Las verás con calma en dos lecciones. Por ahora fíjate en lo que te ahorra: sin ella necesitarías un bucle con cuidado especial.

> [!error] No quites elementos dentro de un *for-each*
>
> Si haces `grupo.remove(a)` dentro de `for (Alumno a : grupo)`, Java lanza `ConcurrentModificationException`: no puedes cambiar una lista mientras la recorres así. Usa `removeIf`.

## Listas inmutables: `List.of`

Cuando conoces los elementos de antemano y no van a cambiar, **`List.of(…)`** crea una lista en una línea:

```java title="Inmutable.java"
void main() {
    List<String> periodos = List.of("Primero", "Segundo", "Tercero");
    IO.println(periodos);

    try {
        periodos.add("Cuarto");
    } catch (UnsupportedOperationException e) {
        IO.println("No se puede modificar una lista creada con List.of");
    }

    List<String> copia = new ArrayList<>(periodos);
    copia.add("Extraordinario");
    IO.println(copia);
}
```

```salida
[Primero, Segundo, Tercero]
No se puede modificar una lista creada con List.of
[Primero, Segundo, Tercero, Extraordinario]
```

- `List.of` crea una lista **inmutable**: no se puede añadir, quitar ni cambiar nada. Tampoco acepta `null`.
- Para tener una copia modificable, pásala a `new ArrayList<>(…)`.
- Al revés, **`List.copyOf(lista)`** crea una copia inmutable de cualquier lista. Es perfecta para devolver datos internos de una clase sin que nadie pueda tocarlos (¿recuerdas el `clone()` de la lección de encapsulamiento?).

## Primero, último y al revés

Las listas tienen métodos para sus extremos:

```java title="Extremos.java"
void main() {
    List<Integer> calificaciones = new ArrayList<>(List.of(7, 9, 8, 10));

    IO.println(calificaciones.getFirst());
    IO.println(calificaciones.getLast());
    IO.println(calificaciones.reversed());

    calificaciones.addFirst(6);
    calificaciones.removeLast();
    IO.println(calificaciones);

    Collections.sort(calificaciones);
    IO.println(calificaciones);
}
```

```salida
7
10
[10, 8, 9, 7]
[6, 7, 9, 8]
[6, 7, 8, 9]
```

- `getFirst()`, `getLast()`, `addFirst()`, `addLast()`, `removeFirst()` y `removeLast()` trabajan con los extremos.
- `reversed()` devuelve una **vista** de la lista al revés, sin copiarla.
- **`Collections.sort`** ordena la lista (por el orden natural de sus elementos). También existe `lista.sort(comparador)`, que verás con las lambdas.

> [!resumen] En resumen
>
> `List<T> lista = new ArrayList<>();` crea una lista que crece sola. `add`, `get`, `set`, `remove`, `size`, `contains` e `indexOf` son lo básico, y los que buscan usan `equals`. Se recorre con *for-each*; para quitar mientras recorres, `removeIf`. `List.of(…)` crea listas inmutables y `List.copyOf` copias inmutables. `getFirst`, `getLast` y `reversed` trabajan con los extremos, y `Collections.sort` ordena.

> [!ejercicio] Practica
>
> 1. Pide nombres hasta que escriban una línea vacía, guárdalos en una lista y muéstralos ordenados.
> 2. Dada una lista de calificaciones, quita las menores que 6 con `removeIf` y muestra cuántas quedan.
> 3. Escribe un método `List<Integer> pares(List<Integer> numeros)` que devuelva una lista nueva solo con los pares.
> 4. Reescribe `Libreta` del proyecto anterior con una `List<Alumno>` en lugar del arreglo y el contador. ¿Cuántas líneas te ahorras?
