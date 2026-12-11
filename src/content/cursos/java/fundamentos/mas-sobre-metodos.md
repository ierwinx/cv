---
titulo: "Más sobre métodos"
resumen: "Sobrecarga (varios métodos con el mismo nombre), número variable de argumentos con `...`, qué pasa con los datos que pasas (paso por valor), el ámbito de las variables y la recursión."
minutos: 14
orden: 13
---

Ya sabes escribir métodos. En esta lección verás cuatro ideas que aparecen en cuanto los usas en serio.

## Sobrecarga: mismo nombre, distintos parámetros

En Java puedes tener **varios métodos con el mismo nombre** siempre que sus parámetros sean distintos (en cantidad o en tipo). Java elige cuál llamar según los argumentos:

```java title="Sobrecarga.java"
void main() {
    IO.println(promedio(8, 9));
    IO.println(promedio(8, 9, 10));
    IO.println(promedio(new double[] {7, 8, 9, 10}));
}

double promedio(double a, double b) {
    return (a + b) / 2;
}

double promedio(double a, double b, double c) {
    return (a + b + c) / 3;
}

double promedio(double[] valores) {
    double suma = 0;
    for (double v : valores) {
        suma += v;
    }
    return suma / valores.length;
}
```

```salida
8.5
9.0
8.5
```

Esto se llama **sobrecarga** (*overloading*). Lo has usado sin saberlo: `IO.println` tiene versiones para textos, números, `boolean`…, y por eso le puedes pasar cualquier cosa. Lo que **no** puede cambiar solo es el tipo de retorno: dos métodos `promedio(double a, double b)` que devuelvan tipos distintos no se pueden distinguir y no compilan.

Fíjate también en `new double[] {7, 8, 9, 10}`: es la forma de crear un arreglo **en el mismo lugar donde lo pasas**, sin guardarlo antes en una variable.

## Cualquier cantidad de argumentos: `...`

Escribir una versión por cada cantidad no escala. Con **tres puntos** después del tipo, el método acepta **cualquier número de argumentos**, que dentro recibe como un arreglo:

```java title="Varargs.java"
void main() {
    IO.println(promedio(8, 9));
    IO.println(promedio(10, 9, 8, 7, 6));
    IO.println(promedio());
}

double promedio(double... valores) {
    if (valores.length == 0) {
        return 0;
    }
    double suma = 0;
    for (double v : valores) {
        suma += v;
    }
    return suma / valores.length;
}
```

```salida
8.5
8.0
0.0
```

A esto se le llama ***varargs*** (argumentos variables). Solo puede haber uno por método y tiene que ser **el último** parámetro: `void registrar(String alumno, double... calificaciones)`. Métodos como `List.of(…)` o `"…".formatted(…)` funcionan así.

## Paso por valor

¿Qué pasa con una variable cuando la pasas a un método que cambia su parámetro?

```java title="PorValor.java"
void main() {
    int puntos = 10;
    duplicar(puntos);
    IO.println("Después de duplicar: " + puntos);

    int[] notas = {5, 6};
    subirUnPunto(notas);
    IO.println("Notas: " + Arrays.toString(notas));
}

void duplicar(int n) {
    n = n * 2;
}

void subirUnPunto(int[] valores) {
    for (int i = 0; i < valores.length; i++) {
        valores[i]++;
    }
}
```

```salida
Después de duplicar: 10
Notas: [6, 7]
```

Java **siempre pasa una copia** del valor. Esto se llama **paso por valor**:

- Con un **primitivo**, el método recibe una copia del número. Cambiar `n` no toca `puntos`. Si quieres el resultado, el método debe **devolverlo**: `puntos = duplicar(puntos);`.
- Con un **arreglo** (o cualquier objeto), lo que se copia es **la referencia**, la "dirección". El método y `main` apuntan al **mismo** arreglo, así que los cambios en sus elementos se ven fuera.

Lo entenderás del todo en la lección de referencias del módulo de clases. Por ahora: **los primitivos no cambian al pasarlos; el contenido de los arreglos y objetos, sí**.

> [!consejo] Mejor devolver que modificar
>
> Un método que modifica lo que le pasan sorprende a quien lo usa. Siempre que puedas, prefiere métodos que **reciben datos y devuelven un resultado nuevo**, sin tocar nada más. Son más fáciles de entender y de probar.

## El ámbito de las variables

Cada método tiene sus propias variables. Las que declaras en `main` no existen en otros métodos, y viceversa:

```java title="AmbitoMetodos.java" falla
void main() {
    int total = 5;
    mostrar();
}

void mostrar() {
    IO.println(total);
}
```

`total` es una **variable local** de `main`: el compilador dice `cannot find symbol` en `mostrar`. Si un método necesita un dato, **pásaselo como parámetro**. Eso hace explícito qué usa cada método.

Por eso dos métodos pueden tener variables con el mismo nombre (`suma`, `i`…) sin estorbarse: cada una vive en su método.

## Recursión: un método que se llama a sí mismo

Un método puede llamarse a sí mismo. Suena raro, pero algunos problemas se describen así de forma natural. El factorial de 5 (5 × 4 × 3 × 2 × 1) es 5 por el factorial de 4, que es 4 por el factorial de 3…

```java title="Factorial.java"
void main() {
    IO.println(factorial(5));
    IO.println(factorial(10));
}

long factorial(int n) {
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}
```

```salida
120
3628800
```

Toda recursión necesita un **caso base** que **no** vuelva a llamarse (aquí, `n <= 1`); si no, se llama para siempre hasta que Java se queda sin memoria y lanza un `StackOverflowError`. La recursión aparecerá poco en este curso, pero conviene que la reconozcas: es útil para recorrer carpetas dentro de carpetas o estructuras en forma de árbol.

> [!resumen] En resumen
>
> Puedes sobrecargar un método con el mismo nombre y distintos parámetros. `tipo... nombre` acepta cualquier cantidad de argumentos como arreglo, y va al final. Java pasa siempre una copia: los primitivos no cambian fuera del método, pero el contenido de arreglos y objetos sí. Las variables locales solo existen en su método. Un método recursivo se llama a sí mismo y necesita un caso base.

> [!ejercicio] Practica
>
> 1. Escribe dos versiones de `area`: `area(double lado)` para un cuadrado y `area(double ancho, double alto)` para un rectángulo.
> 2. Escribe `int maximo(int... numeros)` que devuelva el mayor. ¿Qué debería hacer si no le pasan nada?
> 3. Escribe un método que reciba un `int[]` y **devuelva** un arreglo nuevo con cada valor duplicado, sin cambiar el original.
> 4. Escribe una versión recursiva de `int sumarHasta(int n)` que sume de 1 a `n`.
