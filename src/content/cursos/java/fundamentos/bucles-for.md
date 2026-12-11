---
titulo: "Contar con for"
resumen: "El bucle `for` para repetir un número conocido de veces: sus tres partes (inicio, condición y paso), contar hacia atrás o de dos en dos, recorrer un texto y anidar bucles para hacer tablas."
minutos: 12
orden: 10
---

En la lección anterior, casi todos los bucles tenían la misma forma: una variable que empieza en un valor, una condición que la revisa y un `++` al final. Es tan común que tiene su propio bucle, **`for`**, que junta las tres cosas en una sola línea.

## Las tres partes de `for`

```java title="Contar.java"
void main() {
    for (int i = 1; i <= 5; i++) {
        IO.println("Vuelta " + i);
    }
}
```

```salida
Vuelta 1
Vuelta 2
Vuelta 3
Vuelta 4
Vuelta 5
```

Entre los paréntesis hay tres partes separadas por `;`:

| Parte | En el ejemplo | Cuándo se ejecuta |
| --- | --- | --- |
| Inicio | `int i = 1` | Una sola vez, antes de empezar. |
| Condición | `i <= 5` | Antes de cada vuelta. Si es `false`, el bucle termina. |
| Paso | `i++` | Al final de cada vuelta. |

Es exactamente el `while` con contador, pero todo lo que controla el bucle está **a la vista en una línea**, y es más difícil olvidar el `i++`. La variable `i` (de *índice*) solo existe dentro del `for`.

> [!consejo] `for` o `while`
>
> Usa `for` cuando sabes **cuántas vueltas** habrá (5 alumnos, 10 números, cada letra de un texto). Usa `while` cuando dependes de algo que no sabes de antemano (hasta que escriban "salir", hasta que el dato sea válido).

## Otras formas de contar

El paso puede ser cualquier cosa:

```java title="Pasos.java"
void main() {
    for (int i = 10; i >= 1; i--) {
        IO.print(i + " ");
    }
    IO.println();

    for (int i = 0; i <= 20; i += 5) {
        IO.print(i + " ");
    }
    IO.println();
}
```

```salida
10 9 8 7 6 5 4 3 2 1 
0 5 10 15 20 
```

## Empezar en 0

En programación es muy habitual contar **desde 0** y usar `<` en lugar de `<=`. Así, `for (int i = 0; i < 5; i++)` da exactamente **5 vueltas** (0, 1, 2, 3 y 4). Parece raro, pero encaja con que las posiciones de los textos (y de los arreglos de la siguiente lección) empiezan en 0:

```java title="Letras.java"
void main() {
    String palabra = "Java";
    for (int i = 0; i < palabra.length(); i++) {
        IO.println(i + ": " + palabra.charAt(i));
    }
}
```

```salida
0: J
1: a
2: v
3: a
```

Las posiciones válidas van de `0` a `length() - 1`. Con `i < palabra.length()` nunca te sales.

## Calcular con `for`

```java title="Tabla.java"
void main() {
    int numero = 7;
    for (int i = 1; i <= 10; i++) {
        IO.println("%d x %2d = %2d".formatted(numero, i, numero * i));
    }
}
```

```salida
7 x  1 =  7
7 x  2 = 14
7 x  3 = 21
7 x  4 = 28
7 x  5 = 35
7 x  6 = 42
7 x  7 = 49
7 x  8 = 56
7 x  9 = 63
7 x 10 = 70
```

## Bucles dentro de bucles

Un `for` puede ir dentro de otro. Por cada vuelta del de fuera, el de dentro da **todas** sus vueltas:

```java title="Cuadricula.java"
void main() {
    for (int fila = 1; fila <= 3; fila++) {
        for (int columna = 1; columna <= 4; columna++) {
            IO.print("(" + fila + "," + columna + ") ");
        }
        IO.println();
    }
}
```

```salida
(1,1) (1,2) (1,3) (1,4) 
(2,1) (2,2) (2,3) (2,4) 
(3,1) (3,2) (3,3) (3,4) 
```

3 filas × 4 columnas = 12 vueltas del bucle de dentro en total. Usa nombres que digan qué cuenta cada uno (`fila`, `columna`), no `i` y `j`, cuando haya más de un nivel.

`break` y `continue` funcionan igual que en `while`. Dentro de bucles anidados, afectan solo al bucle **más cercano**.

> [!resumen] En resumen
>
> `for (inicio; condición; paso) { … }` repite un número conocido de veces y junta todo el control del bucle en una línea. Lo habitual es contar desde 0 con `<`: `for (int i = 0; i < n; i++)` da `n` vueltas. El paso puede ser `i--`, `i += 5`… Los bucles se pueden anidar: por cada vuelta del de fuera, el de dentro da todas las suyas.

> [!ejercicio] Practica
>
> 1. Imprime los números del 1 al 100 que sean múltiplos de 7.
> 2. Pide una palabra e imprímela al revés recorriéndola desde `length() - 1` hasta `0`.
> 3. Pide cuántos alumnos hay, luego pide la calificación de cada uno con un `for` y muestra el promedio.
> 4. Imprime este triángulo con dos bucles anidados (la fila `n` tiene `n` asteriscos):
>
>    ```texto
>    *
>    **
>    ***
>    ****
>    ```
