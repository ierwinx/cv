---
titulo: "Repetir con while"
resumen: "Repite código mientras se cumpla una condición con `while`, garantiza al menos una vuelta con `do`–`while`, sal antes con `break`, salta una vuelta con `continue` y evita los bucles infinitos."
minutos: 12
orden: 9
---

Una de las cosas que hacen útil a una computadora es que **no se cansa de repetir**. Un **bucle** es un bloque de código que se ejecuta una y otra vez. El más sencillo es **`while`** ("mientras").

## `while`: mientras se cumpla

```java title="Cuenta.java"
void main() {
    int numero = 1;

    while (numero <= 5) {
        IO.println("Vuelta " + numero);
        numero++;
    }

    IO.println("Terminado");
}
```

```salida
Vuelta 1
Vuelta 2
Vuelta 3
Vuelta 4
Vuelta 5
Terminado
```

Funciona así:

1. Revisa la condición (`numero <= 5`).
2. Si es `true`, ejecuta el bloque completo y **vuelve al paso 1**.
3. Si es `false`, salta el bloque y sigue con lo de después.

Cada repetición se llama **vuelta** o **iteración**. La línea `numero++` es crucial: es lo que hace que, tarde o temprano, la condición deje de cumplirse.

> [!error] El bucle infinito
>
> Si olvidas `numero++`, `numero` vale 1 para siempre, la condición nunca es `false` y el programa imprime "Vuelta 1" sin parar. Si te pasa, pulsa <kbd>Ctrl</kbd> + <kbd>C</kbd> en la terminal. Antes de escribir un bucle, pregúntate siempre: **¿qué hace que termine?**

## Repetir hasta que el dato sea válido

`while` brilla cuando **no sabes cuántas vueltas** habrá. Por ejemplo, volver a preguntar hasta que la respuesta sea correcta:

```java title="Validar.java"
void main() {
    int calificacion = Integer.parseInt(IO.readln("Calificación (0-10): "));

    while (calificacion < 0 || calificacion > 10) {
        IO.println("Fuera de rango, intenta de nuevo.");
        calificacion = Integer.parseInt(IO.readln("Calificación (0-10): "));
    }

    IO.println("Guardada: " + calificacion);
}
```

<!-- entrada: 15\n-2\n9 -->
```salida
Calificación (0-10): 15
Fuera de rango, intenta de nuevo.
Calificación (0-10): -2
Fuera de rango, intenta de nuevo.
Calificación (0-10): 9
Guardada: 9
```

## `do`–`while`: al menos una vez

En el ejemplo anterior, la pregunta está escrita dos veces: una antes del bucle y otra dentro. Con **`do`–`while`**, el bloque se ejecuta primero y la condición se revisa **al final**, así que siempre hay al menos una vuelta:

```java title="ValidarDo.java"
void main() {
    int calificacion;

    do {
        calificacion = Integer.parseInt(IO.readln("Calificación (0-10): "));
    } while (calificacion < 0 || calificacion > 10);

    IO.println("Guardada: " + calificacion);
}
```

<!-- entrada: 11\n7 -->
```salida
Calificación (0-10): 11
Calificación (0-10): 7
Guardada: 7
```

Fíjate en el `;` después del `while (…)` final. Y en que `calificacion` se declara **fuera** del bloque: si la declararas dentro, no existiría en la condición ni después del bucle.

## Acumular resultados

Un patrón que usarás siempre: una variable que **acumula** algo vuelta a vuelta.

```java title="Suma.java"
void main() {
    int suma = 0;
    int cuantos = 0;

    String texto = IO.readln("Calificación (vacío para terminar): ");
    while (!texto.isBlank()) {
        suma += Integer.parseInt(texto);
        cuantos++;
        texto = IO.readln("Calificación (vacío para terminar): ");
    }

    if (cuantos > 0) {
        IO.println("Promedio de %d calificaciones: %.2f".formatted(cuantos, (double) suma / cuantos));
    }
}
```

<!-- entrada: 8\n9\n10\n -->
```salida
Calificación (vacío para terminar): 8
Calificación (vacío para terminar): 9
Calificación (vacío para terminar): 10
Calificación (vacío para terminar): 
Promedio de 3 calificaciones: 9.00
```

`suma` y `cuantos` empiezan en 0 **antes** del bucle y crecen dentro. Al final tienen el total. A estas variables se les llama **acumulador** y **contador**.

## `break`: salir ya

**`break`** termina el bucle en ese momento, aunque la condición siga siendo `true`. Permite escribir el ejemplo anterior sin repetir la pregunta:

```java title="ConBreak.java"
void main() {
    int suma = 0;

    while (true) {
        String texto = IO.readln("Número (0 para terminar): ");
        int numero = Integer.parseInt(texto);
        if (numero == 0) {
            break;
        }
        suma += numero;
    }

    IO.println("Suma: " + suma);
}
```

<!-- entrada: 4\n6\n0 -->
```salida
Número (0 para terminar): 4
Número (0 para terminar): 6
Número (0 para terminar): 0
Suma: 10
```

`while (true)` es un bucle infinito a propósito: la única salida es el `break`. Es un patrón común y legítimo, siempre que la salida sea clara.

## `continue`: saltar a la siguiente vuelta

**`continue`** se salta lo que queda de la vuelta actual y vuelve a revisar la condición:

```java title="SoloPares.java"
void main() {
    int n = 0;
    while (n < 10) {
        n++;
        if (n % 2 != 0) {
            continue;
        }
        IO.print(n + " ");
    }
    IO.println();
}
```

```salida
2 4 6 8 10 
```

> [!resumen] En resumen
>
> `while (condición) { … }` repite mientras la condición sea `true`; algo dentro debe hacer que deje de serlo. `do { … } while (condición);` ejecuta al menos una vez. Los acumuladores y contadores empiezan antes del bucle. `break` sale del bucle y `continue` salta a la siguiente vuelta. Un bucle infinito se detiene con <kbd>Ctrl</kbd> + <kbd>C</kbd>.

> [!ejercicio] Practica
>
> 1. Imprime una cuenta regresiva del 10 al 1 y luego "¡Despegue!".
> 2. Pide números hasta que escriban 0 y muestra el mayor de todos.
> 3. Pide una contraseña hasta que escriban `java27`, con un máximo de 3 intentos. Si se acaban, muestra "Bloqueado".
> 4. Calcula cuántos años tarda en duplicarse un ahorro de 1000 al 7 % anual (multiplica por `1.07` cada año).
