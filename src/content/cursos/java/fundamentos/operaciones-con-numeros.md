---
titulo: "Operaciones con números"
resumen: "Suma, resta, multiplicación, división y resto (`%`). La trampa de la división entera, mezclar `int` y `double`, convertir con *casting*, abreviaturas como `+=` y `++`, y la clase `Math`."
minutos: 14
orden: 3
---

Calcular es una de las cosas que mejor hace una computadora. En esta lección verás los operadores de Java y, sobre todo, una trampa en la que cae todo el mundo al empezar.

## Los operadores básicos

```java title="Operaciones.java"
void main() {
    int a = 17;
    int b = 5;

    IO.println(a + b);
    IO.println(a - b);
    IO.println(a * b);
    IO.println(a / b);
    IO.println(a % b);
}
```

```salida
22
12
85
3
2
```

| Operador | Significa | `17 ? 5` |
| --- | --- | --- |
| `+` | Suma | `22` |
| `-` | Resta | `12` |
| `*` | Multiplicación | `85` |
| `/` | División | `3` (¡ojo!) |
| `%` | Resto de la división | `2` |

## La trampa: la división entera

`17 / 5` da `3`, no `3.4`. **Cuando divides dos enteros, Java hace división entera**: calcula el cociente y descarta los decimales (no redondea: los corta). El resto, lo que sobra, lo da el operador `%`: 17 entre 5 es 3 y sobran 2.

El resto es más útil de lo que parece:

- `n % 2 == 0` dice si un número es par.
- `minutos % 60` da los minutos que sobran después de contar las horas completas.

Para obtener decimales, **al menos uno de los dos números tiene que ser decimal**:

```java title="Division.java"
void main() {
    IO.println(17 / 5);
    IO.println(17.0 / 5);
    IO.println(17 / 5.0);

    int suma = 26;
    int materias = 3;
    double promedioMal = suma / materias;
    double promedioBien = (double) suma / materias;

    IO.println(promedioMal);
    IO.println(promedioBien);
}
```

```salida
3
3.4
3.4
8.0
8.666666666666666
```

Fíjate en `promedioMal`: aunque la variable es `double`, la división `suma / materias` se hizo **antes**, entre dos `int`, y dio `8`. Después ese `8` se guardó como `8.0`. El daño ya estaba hecho.

## Convertir entre tipos: *casting*

En `promedioBien` aparece algo nuevo: `(double) suma`. Escribir un tipo entre paréntesis delante de un valor lo **convierte** a ese tipo. Eso se llama ***casting*** (o conversión explícita).

- De `int` a `double` no se pierde nada, y por eso Java lo hace solo cuando hace falta: `double d = 5;` guarda `5.0`.
- De `double` a `int` **se pierden los decimales**, y por eso Java te obliga a pedirlo expresamente:

```java title="Casting.java"
void main() {
    double precio = 19.99;
    int entero = (int) precio;
    IO.println(entero);

    long grande = 3_000_000_000L;
    int cortado = (int) grande;
    IO.println(cortado);
}
```

```salida
19
-1294967296
```

`(int) 19.99` da `19`: corta, no redondea. Y convertir un `long` que no cabe en `int` da un número absurdo (desbordamiento otra vez). El *casting* es una forma de decirle al compilador "ya sé lo que hago": úsalo con cuidado.

## El orden de las operaciones

Igual que en matemáticas, `*`, `/` y `%` van antes que `+` y `-`. Usa paréntesis para cambiar el orden, o simplemente para que se lea mejor:

```java title="Orden.java"
void main() {
    IO.println(2 + 3 * 4);
    IO.println((2 + 3) * 4);
    IO.println((8.5 + 9 + 7.5) / 3);
}
```

```salida
14
20
8.333333333333334
```

## Abreviaturas

Cambiar una variable a partir de su propio valor es tan común que tiene atajos:

```java title="Abreviaturas.java"
void main() {
    int puntos = 10;

    puntos += 5;   // puntos = puntos + 5
    IO.println(puntos);

    puntos -= 3;   // puntos = puntos - 3
    IO.println(puntos);

    puntos *= 2;   // puntos = puntos * 2
    IO.println(puntos);

    puntos++;      // puntos = puntos + 1
    IO.println(puntos);

    puntos--;      // puntos = puntos - 1
    IO.println(puntos);
}
```

```salida
15
12
24
25
24
```

`++` y `--` suman o restan uno. Los verás muchísimo en los bucles. Úsalos siempre en una línea propia, como aquí: escritos dentro de otras expresiones (`x = y++ + ++y`) se vuelven muy difíciles de leer.

## La clase `Math`

Para operaciones más avanzadas, Java trae la clase **`Math`**:

```java title="Matematicas.java"
void main() {
    IO.println(Math.max(7, 12));
    IO.println(Math.min(7, 12));
    IO.println(Math.abs(-4));
    IO.println(Math.pow(2, 10));
    IO.println(Math.sqrt(81));
    IO.println(Math.round(8.666));
    IO.println(Math.round(8.666 * 10) / 10.0);
}
```

```salida
12
7
4
1024.0
9.0
9
8.7
```

- `Math.pow(base, exponente)` eleva a una potencia; `Math.sqrt` saca la raíz cuadrada. Las dos devuelven `double`.
- `Math.round` redondea al entero más cercano.
- El último truco redondea a **un decimal**: multiplica por 10, redondea y vuelve a dividir entre `10.0` (con punto, para que la división no sea entera).

> [!nota] Los decimales no son exactos
>
> Prueba `IO.println(0.1 + 0.2);` en JShell: verás `0.30000000000000004`. No es un fallo de Java, sino de cómo **todas** las computadoras guardan los decimales en binario. Para cuentas con dinero, donde un centavo importa, se usa la clase `BigDecimal`, que aprenderás cuando la necesites con la base de datos.

> [!resumen] En resumen
>
> Los operadores son `+ - * / %`. Entre dos `int`, `/` hace división entera y `%` da el resto; para obtener decimales, al menos uno debe ser `double`, por ejemplo con el *casting* `(double) x`. `(int)` corta decimales. Usa paréntesis para el orden, `+=` y `++` como atajos, y `Math` para potencias, raíces, máximos y redondeos.

> [!ejercicio] Practica
>
> 1. Calcula el promedio de tres calificaciones enteras (8, 9 y 10, y luego 7, 8 y 8) mostrando decimales.
> 2. Dado un total de `135` minutos, imprime cuántas horas y cuántos minutos son usando `/` y `%`.
> 3. Calcula el área de un círculo de radio 3 con `Math.PI` y redondéala a dos decimales.
> 4. Escribe una línea que diga si `27` es par usando `%`. (Pista: imprime el resultado de `27 % 2 == 0`.)
