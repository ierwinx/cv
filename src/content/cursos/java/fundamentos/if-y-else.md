---
titulo: "Decisiones con if y else"
resumen: "Ejecuta código solo si se cumple una condición con `if`, da una alternativa con `else`, encadena casos con `else if` y elige entre dos valores en una línea con el operador ternario `? :`."
minutos: 12
orden: 7
---

Un programa que siempre hace lo mismo sirve de poco. Con **`if`** ("si") tu programa puede **decidir**: hacer una cosa u otra según los datos.

## `if`: solo si se cumple

```java title="Aprobado.java"
void main() {
    double calificacion = Double.parseDouble(IO.readln("Calificación: "));

    if (calificacion >= 6) {
        IO.println("¡Aprobado!");
    }

    IO.println("Fin del programa");
}
```

<!-- entrada: 8 -->
```salida
Calificación: 8
¡Aprobado!
Fin del programa
```

Si escribes `4`, la línea de "¡Aprobado!" se salta y solo verás "Fin del programa".

- La condición va **entre paréntesis** y tiene que ser un `boolean` (cualquier cosa de la lección anterior).
- Lo que se ejecuta solo si es `true` va **entre llaves**: es el **bloque** del `if`.
- Después del bloque, el programa sigue normalmente.

## `else`: si no

```java title="AprobadoReprobado.java"
void main() {
    double calificacion = Double.parseDouble(IO.readln("Calificación: "));

    if (calificacion >= 6) {
        IO.println("Aprobado");
    } else {
        IO.println("Reprobado");
    }
}
```

<!-- entrada: 5.5 -->
```salida
Calificación: 5.5
Reprobado
```

Con `else`, **siempre** se ejecuta exactamente uno de los dos bloques: nunca los dos, nunca ninguno.

## `else if`: varios casos

Cuando hay más de dos posibilidades, encadena condiciones con `else if`:

```java title="Nivel.java"
void main() {
    double promedio = Double.parseDouble(IO.readln("Promedio: "));

    if (promedio < 0 || promedio > 10) {
        IO.println("Promedio no válido");
    } else if (promedio >= 9) {
        IO.println("Excelente");
    } else if (promedio >= 8) {
        IO.println("Muy bien");
    } else if (promedio >= 6) {
        IO.println("Suficiente");
    } else {
        IO.println("No suficiente");
    }
}
```

<!-- entrada: 8.3 -->
```salida
Promedio: 8.3
Muy bien
```

Java revisa las condiciones **de arriba abajo** y ejecuta **solo el primer bloque** cuya condición se cumpla. Por eso no hace falta escribir `promedio >= 8 && promedio < 9`: si el promedio fuera 9 o más, ya habría entrado en el bloque de arriba. **El orden importa**: si pusieras primero `promedio >= 6`, un 9.5 diría "Suficiente".

El `else` final es opcional y atrapa todo lo que no encajó antes.

## Bloques dentro de bloques

Dentro de un bloque puede ir cualquier código, incluidos otros `if`:

```java title="Anidado.java"
void main() {
    double promedio = 9.6;
    int faltas = 2;

    if (promedio >= 6) {
        IO.println("Aprobado");
        if (promedio >= 9.5 && faltas == 0) {
            IO.println("Con diploma de excelencia");
        } else if (promedio >= 9.5) {
            IO.println("Casi diploma: tuvo " + faltas + " faltas");
        }
    }
}
```

```salida
Aprobado
Casi diploma: tuvo 2 faltas
```

Intenta no anidar más de dos o tres niveles: el código se vuelve difícil de seguir. Muchas veces se puede aplanar combinando condiciones con `&&`.

## Las variables viven dentro de su bloque

Una variable declarada **dentro** de unas llaves solo existe ahí dentro:

```java title="Ambito.java" falla
void main() {
    int edad = 20;
    if (edad >= 18) {
        String mensaje = "Mayor de edad";
    }
    IO.println(mensaje);
}
```

```consola
$ java Ambito.java
Ambito.java:6: error: cannot find symbol
    IO.println(mensaje);
               ^
  symbol:   variable mensaje
  location: class Ambito
1 error
error: compilation failed
```

Si necesitas el valor fuera, declara la variable **antes** del `if`. Esa zona donde existe una variable se llama su **ámbito** (*scope*).

## El operador ternario `? :`

Cuando solo quieres elegir **un valor** entre dos según una condición, hay una forma compacta:

```java title="Ternario.java"
void main() {
    double calificacion = 7.5;
    String resultado = calificacion >= 6 ? "Aprobado" : "Reprobado";
    IO.println(resultado);

    int alumnos = 1;
    IO.println(alumnos + (alumnos == 1 ? " alumno" : " alumnos"));
}
```

```salida
Aprobado
1 alumno
```

Se lee: *condición* `?` *valor si es true* `:` *valor si es false*. Úsalo para elecciones simples como estas. Si dentro empiezas a meter otro ternario, vuelve al `if`.

> [!consejo] Siempre con llaves
>
> Java permite omitir las llaves si el bloque tiene una sola línea (`if (x > 0) IO.println("positivo");`). Funciona, pero cuando más tarde añades una segunda línea es facilísimo olvidar ponerlas y que esa línea se ejecute siempre. Pon llaves siempre: es la convención de casi todos los equipos.

> [!resumen] En resumen
>
> `if (condición) { … }` ejecuta un bloque solo si la condición es `true`; `else { … }` da la alternativa, y `else if` encadena casos que se revisan en orden hasta el primero que se cumpla. Las variables declaradas dentro de un bloque solo existen en él. `condición ? a : b` elige entre dos valores en una línea.

> [!ejercicio] Practica
>
> 1. Pide un número e indica si es positivo, negativo o cero.
> 2. Pide la edad y di si la persona puede votar (18 o más) o cuántos años le faltan.
> 3. Pide una calificación de 0 a 10 y conviértela en letra: A (9–10), B (8–8.9), C (7–7.9), D (6–6.9) o F (menos de 6). Si está fuera de rango, avisa.
> 4. Pide un año y di si es bisiesto: divisible entre 4, excepto los divisibles entre 100 que no lo son entre 400.
