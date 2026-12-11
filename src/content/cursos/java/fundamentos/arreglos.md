---
titulo: "Arreglos"
resumen: "Guarda muchos datos del mismo tipo en un arreglo: crearlo con valores o con `new`, leer y cambiar posiciones, `length`, recorrerlo con `for` y con el *for-each*, imprimirlo y ordenarlo con `Arrays`, y las tablas de dos dimensiones."
minutos: 16
orden: 11
---

Imagina que tienes las calificaciones de 30 alumnos. Crear 30 variables (`calificacion1`, `calificacion2`…) sería absurdo. Para guardar **muchos datos del mismo tipo** juntos, Java tiene los **arreglos** (*arrays*).

## Crear un arreglo

```java title="Arreglo.java"
void main() {
    int[] calificaciones = {8, 9, 7, 10, 6};

    IO.println(calificaciones[0]);
    IO.println(calificaciones[3]);
    IO.println(calificaciones.length);
}
```

```salida
8
10
5
```

- **`int[]`** se lee "arreglo de `int`". Los corchetes indican que no es un número, sino muchos.
- Entre llaves van los valores iniciales, separados por comas.
- Cada valor ocupa una **posición** numerada desde **0**. Para leerla, escribe el nombre y la posición entre corchetes: `calificaciones[0]` es el primero.
- **`length`** dice cuántos elementos tiene. Ojo: aquí va **sin paréntesis**, a diferencia de `length()` en los textos.

```texto
posición:     0    1    2    3    4
           ┌────┬────┬────┬────┬────┐
valor:     │  8 │  9 │  7 │ 10 │  6 │
           └────┴────┴────┴────┴────┘
```

La última posición es siempre `length - 1`. Si pides una que no existe, Java lanza la `ArrayIndexOutOfBoundsException` que viste en la lección de errores.

## Cambiar un elemento

```java title="Cambiar.java"
void main() {
    String[] materias = {"Matemáticas", "Español", "Historia"};
    materias[2] = "Ciencias";

    IO.println(materias[2]);
}
```

```salida
Ciencias
```

## Crear un arreglo vacío con `new`

Si todavía no conoces los valores, crea el arreglo indicando **cuántos** elementos tendrá:

```java title="ConNew.java"
void main() {
    double[] promedios = new double[3];
    IO.println(promedios[0]);

    promedios[0] = 8.5;
    promedios[1] = 9.1;
    IO.println(promedios[0] + ", " + promedios[1] + ", " + promedios[2]);
}
```

```salida
0.0
8.5, 9.1, 0.0
```

`new double[3]` crea un arreglo de 3 `double`. Java lo rellena con un **valor por defecto**: `0` para números, `false` para `boolean` y `null` para textos y demás referencias.

> [!aviso] El tamaño no cambia
>
> Un arreglo tiene **tamaño fijo**: una vez creado con 3 posiciones, tendrá 3 para siempre. Si necesitas una colección que crezca (añadir alumnos sobre la marcha), usarás `ArrayList`, en el módulo de colecciones. Los arreglos siguen siendo importantes: son la base de todo lo demás, y muchos métodos de Java los usan.

## Recorrer un arreglo con `for`

La combinación de arreglo y `for` es de las más comunes en programación:

```java title="Recorrer.java"
void main() {
    int[] calificaciones = {8, 9, 7, 10, 6};
    int suma = 0;

    for (int i = 0; i < calificaciones.length; i++) {
        IO.println("Alumno " + (i + 1) + ": " + calificaciones[i]);
        suma += calificaciones[i];
    }

    IO.println("Promedio: " + (double) suma / calificaciones.length);
}
```

```salida
Alumno 1: 8
Alumno 2: 9
Alumno 3: 7
Alumno 4: 10
Alumno 5: 6
Promedio: 8.0
```

## El *for-each*: cuando no necesitas la posición

Si solo te interesan los valores, no la posición, hay una forma más corta: el ***for-each*** ("para cada uno"):

```java title="ParaCada.java"
void main() {
    int[] calificaciones = {8, 9, 7, 10, 6};
    int mayor = calificaciones[0];

    for (int c : calificaciones) {
        if (c > mayor) {
            mayor = c;
        }
    }

    IO.println("La más alta: " + mayor);
}
```

```salida
La más alta: 10
```

`for (int c : calificaciones)` se lee "para cada `int` `c` **en** `calificaciones`". En cada vuelta, `c` toma el siguiente valor. No hay índice que manejar, así que no te puedes salir del arreglo. **Úsalo siempre que no necesites la posición**; si la necesitas (para imprimirla o para cambiar el elemento), usa el `for` clásico.

## La clase `Arrays`

Java trae herramientas para arreglos en la clase **`Arrays`**:

```java title="HerramientasArrays.java"
void main() {
    int[] calificaciones = {8, 9, 7, 10, 6};

    IO.println(calificaciones);
    IO.println(Arrays.toString(calificaciones));

    Arrays.sort(calificaciones);
    IO.println(Arrays.toString(calificaciones));

    int[] copia = Arrays.copyOf(calificaciones, 7);
    IO.println(Arrays.toString(copia));

    IO.println(Arrays.stream(calificaciones).sum());
}
```

```salida varia
[I@1b6d3586
[8, 9, 7, 10, 6]
[6, 7, 8, 9, 10]
[6, 7, 8, 9, 10, 0, 0]
40
```

- **Imprimir un arreglo directamente** da algo como `[I@1b6d3586` (el tipo y una dirección interna; el número cambia en cada ejecución). Para ver su contenido, usa **`Arrays.toString`**.
- **`Arrays.sort`** lo ordena de menor a mayor. Cambia el arreglo original.
- **`Arrays.copyOf(arreglo, tamaño)`** crea una copia, más grande o más pequeña. Es la forma de "agrandar" un arreglo: crear otro.
- **`Arrays.stream(…).sum()`** suma todos los elementos. Los *streams* tienen su propia lección más adelante, y te ahorrarán muchísimos bucles.

## Arreglos de dos dimensiones

Un arreglo puede contener otros arreglos. Así se representa una **tabla**: por ejemplo, las calificaciones de cada alumno (filas) en cada materia (columnas):

```java title="Tabla.java"
void main() {
    String[] alumnos = {"Ana", "Luis", "Sofía"};
    int[][] calificaciones = {
        {9, 8, 10},
        {7, 6, 8},
        {10, 9, 9},
    };

    for (int fila = 0; fila < calificaciones.length; fila++) {
        int suma = 0;
        for (int columna = 0; columna < calificaciones[fila].length; columna++) {
            suma += calificaciones[fila][columna];
        }
        IO.println("%-6s %.1f".formatted(alumnos[fila], (double) suma / calificaciones[fila].length));
    }
}
```

```salida
Ana    9.0
Luis   7.0
Sofía  9.3
```

`calificaciones[1]` es la fila de Luis (`{7, 6, 8}`) y `calificaciones[1][2]` es su tercera calificación (`8`). La coma después de la última fila es opcional; ponerla facilita añadir filas.

> [!resumen] En resumen
>
> Un arreglo guarda varios valores del mismo tipo: `int[] a = {1, 2, 3};` o `new int[n]` (relleno con 0, `false` o `null`). Las posiciones van de `0` a `length - 1` y el tamaño es fijo. Recórrelo con `for (int i = 0; i < a.length; i++)` si necesitas la posición, o con `for (int x : a)` si no. `Arrays.toString`, `Arrays.sort` y `Arrays.copyOf` son tus aliados. Un `int[][]` es una tabla.

> [!ejercicio] Practica
>
> 1. Crea un arreglo con 6 temperaturas y muestra la mínima, la máxima y el promedio.
> 2. Pide 5 nombres, guárdalos en un `String[]` creado con `new` y luego imprímelos en orden inverso.
> 3. Cuenta cuántas calificaciones de `{8, 5, 9, 4, 10, 6, 5}` son aprobatorias (6 o más).
> 4. Con el arreglo `Tabla.java`, calcula el promedio de cada **materia** (por columnas) en lugar de cada alumno.
