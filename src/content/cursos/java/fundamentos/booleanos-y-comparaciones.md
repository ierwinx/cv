---
titulo: "Booleanos y comparaciones"
resumen: "El tipo `boolean`, los operadores de comparación (`==`, `!=`, `<`, `>=`…) y cómo combinar condiciones con `&&` (y), `||` (o) y `!` (no). La base de todas las decisiones."
minutos: 10
orden: 5
---

Antes de que tu programa pueda tomar decisiones ("si la calificación es 6 o más, está aprobado"), necesitas una forma de expresar preguntas que se respondan con **sí o no**. En Java, esas respuestas son del tipo **`boolean`**, que solo tiene dos valores: **`true`** (verdadero) y **`false`** (falso).

## Comparar

```java title="Comparaciones.java"
void main() {
    int calificacion = 7;

    IO.println(calificacion == 7);
    IO.println(calificacion != 7);
    IO.println(calificacion > 6);
    IO.println(calificacion < 6);
    IO.println(calificacion >= 7);
    IO.println(calificacion <= 5);
}
```

```salida
true
false
true
false
true
false
```

| Operador | Pregunta |
| --- | --- |
| `==` | ¿Son iguales? |
| `!=` | ¿Son distintos? |
| `>` / `<` | ¿Mayor que? / ¿Menor que? |
| `>=` / `<=` | ¿Mayor o igual? / ¿Menor o igual? |

> [!error] `=` guarda, `==` compara
>
> `calificacion = 7` **guarda** un 7; `calificacion == 7` **pregunta** si vale 7. Confundirlos es un clásico. Y recuerda la lección anterior: para textos, `equals`, no `==`.

El resultado de una comparación es un `boolean` como cualquier otro, así que puedes guardarlo en una variable. Ponle un nombre que suene a pregunta: `aprobado`, `esMayorDeEdad`, `tieneDescuento`.

```java title="GuardarCondicion.java"
void main() {
    double promedio = 8.4;
    boolean aprobado = promedio >= 6;
    boolean conMencion = promedio >= 9.5;

    IO.println("¿Aprobado? " + aprobado);
    IO.println("¿Con mención? " + conMencion);
}
```

```salida
¿Aprobado? true
¿Con mención? false
```

## Combinar condiciones

A menudo una pregunta depende de varias cosas. Para eso hay tres **operadores lógicos**:

| Operador | Se lee | Es `true` cuando… |
| --- | --- | --- |
| `&&` | y | **las dos** partes son `true` |
| `\|\|` | o | **al menos una** es `true` |
| `!` | no | la parte es `false` (le da la vuelta) |

```java title="Logicos.java"
void main() {
    double promedio = 8.4;
    int faltas = 12;

    boolean aprobado = promedio >= 6 && faltas <= 10;
    boolean necesitaApoyo = promedio < 7 || faltas > 10;
    boolean reprobado = !aprobado;

    IO.println("Aprobado: " + aprobado);
    IO.println("Necesita apoyo: " + necesitaApoyo);
    IO.println("Reprobado: " + reprobado);
}
```

```salida
Aprobado: false
Necesita apoyo: true
Reprobado: true
```

El alumno tiene buen promedio, pero demasiadas faltas: como `&&` pide que se cumplan **las dos** condiciones, no está aprobado. Para `||` basta una de las dos, y ya tiene más de 10 faltas.

### Rangos

Una pregunta muy común es si un número está **entre** dos valores. En matemáticas escribirías `6 ≤ x ≤ 10`, pero en Java hay que separarlo en dos comparaciones unidas con `&&`:

```java title="Rango.java"
void main() {
    double calificacion = 11;
    boolean valida = calificacion >= 0 && calificacion <= 10;
    IO.println("¿Calificación válida? " + valida);
}
```

```salida
¿Calificación válida? false
```

## Evaluación en cortocircuito

`&&` y `||` son perezosos: si con la primera parte ya saben la respuesta, **no evalúan la segunda**. Con `&&`, si la primera es `false`, el resultado ya es `false`; con `||`, si la primera es `true`, ya es `true`.

Esto no es un detalle técnico: te protege de errores. Por ejemplo, `nombre != null && nombre.length() > 3` nunca lanza `NullPointerException`, porque si `nombre` es `null`, Java no llega a llamar a `length()`.

> [!consejo] Usa paréntesis cuando mezcles
>
> `&&` tiene prioridad sobre `||`, igual que `*` sobre `+`. Pero no obligues a nadie a recordarlo: si mezclas los dos, pon paréntesis. `(a && b) || c` se entiende a la primera.

> [!resumen] En resumen
>
> Un `boolean` vale `true` o `false`. Las comparaciones (`==`, `!=`, `<`, `>`, `<=`, `>=`) dan un `boolean`. Se combinan con `&&` (las dos), `||` (al menos una) y `!` (lo contrario). Un rango se escribe `x >= a && x <= b`. `&&` y `||` no evalúan la segunda parte si no hace falta.

> [!ejercicio] Practica
>
> 1. Guarda una edad y calcula `esMayorDeEdad` (18 o más) e imprímelo.
> 2. Un alumno pasa a la final si tiene promedio de 9 o más **o** si ganó el concurso de ciencias. Escribe la condición con dos variables.
> 3. Escribe una condición que sea `true` si un número es par **y** positivo.
> 4. ¿Qué imprime `IO.println(!(5 > 3) || 2 == 2);`? Piénsalo antes de ejecutarlo.
