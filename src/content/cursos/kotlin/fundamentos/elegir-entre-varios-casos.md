---
titulo: "Elegir entre varios casos: when"
resumen: "Comparar un valor con muchos posibles usando `when`: varios valores por rama, rangos con `in`, `else`, cuándo tiene que cubrir todos los casos, cómo usarlo para dar un valor y `when` sin argumento."
minutos: 12
orden: 12
---

Cuando tienes que comparar **un mismo valor** con muchas posibilidades, una cadena de `else if` se vuelve larga y repetitiva. Para eso existe `when`.

## La forma básica

```kotlin title="Dias.kt"
fun main() {
    val dia = 3

    when (dia) {
        1 -> println("Lunes")
        2 -> println("Martes")
        3 -> println("Miércoles")
        4 -> println("Jueves")
        5 -> println("Viernes")
        else -> println("Fin de semana")
    }
}
```

```salida
Miércoles
```

Se lee: "cuando `dia` sea 1, imprime Lunes; cuando sea 2…". Kotlin compara `dia` con cada **rama** de arriba abajo, ejecuta la **primera** que coincida y sale del `when`. La flecha `->` separa el valor de lo que se hace. `else` es la rama "cualquier otro valor".

Lo mismo con `else if` necesitaría repetir `dia ==` en cada línea. Con `when`, el valor se escribe una sola vez y cada caso queda alineado y fácil de leer.

Si una rama necesita varias líneas, usa llaves:

```kotlin
when (dia) {
    1 -> {
        println("Lunes")
        println("Empieza la semana")
    }
    else -> println("Otro día")
}
```

## Varios valores en una rama

Separa los valores con comas:

```kotlin title="TipoDeDia.kt"
fun main() {
    val dia = 6

    when (dia) {
        1, 2, 3, 4, 5 -> println("Día laborable")
        6, 7 -> println("Fin de semana")
        else -> println("Ese día no existe")
    }
}
```

```salida
Fin de semana
```

## Rangos con `in`

Una rama puede comprobar si el valor está **dentro de un rango**. Kotlin tiene dos formas de escribirlos:

| Rango | Incluye | Ejemplo |
| --- | --- | --- |
| `a..b` | De `a` a `b`, **los dos incluidos**. | `1..5` es 1, 2, 3, 4 y 5. |
| `a..<b` | De `a` a `b`, **sin incluir `b`**. | `1..<5` es 1, 2, 3 y 4. |

```kotlin title="Rangos.kt"
fun main() {
    val nota = 8

    when (nota) {
        in 9..10 -> println("Excelente")
        in 7..<9 -> println("Bien")
        6 -> println("Suficiente")
        in 0..<6 -> println("Reprobado")
        else -> println("Nota no válida")
    }
}
```

```salida
Bien
```

Compáralo con la cadena de `else if` de hace dos lecciones: aquí cada rama dice exactamente qué valores cubre, sin depender del orden. `in` también funciona fuera del `when`: `if (hora in 9..<18)` es la forma elegante de la comprobación de horario de la lección anterior. Volverás a ver los rangos a fondo en el bloque de bucles.

## Con textos

`when` funciona con cualquier tipo que se pueda comparar, también `String`:

```kotlin title="Comandos.kt"
fun main() {
    val comando = "salir"

    when (comando) {
        "ayuda" -> println("Comandos: ayuda, jugar, salir")
        "jugar" -> println("¡Empieza la partida!")
        "salir" -> println("Hasta pronto.")
        else -> println("No conozco el comando «$comando».")
    }
}
```

```salida
Hasta pronto.
```

## Sin caídas a la siguiente rama

En lenguajes como C o Java (con su `switch`), si olvidas un `break`, la ejecución "se cae" al caso siguiente. En Kotlin no: cada rama termina sola y nunca entra en la de abajo.

## `when` para dar un valor

Igual que `if`, un `when` puede producir un valor que guardas directamente. Cada rama contiene solo el valor:

```kotlin title="NombreDelDia.kt"
fun main() {
    val dia = 5

    val nombre = when (dia) {
        1 -> "Lunes"
        2 -> "Martes"
        3 -> "Miércoles"
        4 -> "Jueves"
        5 -> "Viernes"
        6, 7 -> "Fin de semana"
        else -> "Desconocido"
    }

    println(nombre)
}
```

```salida
Viernes
```

Cuando usas `when` para dar un valor, tiene que ser **exhaustivo**: para cualquier valor posible, alguna rama debe coincidir. Como un `Int` puede valer cualquier número, necesitas `else`:

```kotlin title="SinElse.kt" falla
fun main() {
    val dia = 3
    val nombre = when (dia) {
        1 -> "Lunes"
    }
}
```

```salida
SinElse.kt:3:18: error: 'when' expression must be exhaustive. Add an 'else' branch.
```

Es una red de seguridad: te obliga a pensar qué pasa con los valores que no esperabas. (Cuando `when` solo ejecuta acciones, sin dar un valor, el `else` es opcional; aun así, ponerlo suele ser buena idea.)

## `when` sin argumento

Si escribes `when` **sin** valor entre paréntesis, cada rama es una condición completa, como en una cadena de `else if`:

```kotlin title="SinArgumento.kt"
fun main() {
    val temperatura = 28
    val llueve = true

    val consejo = when {
        llueve -> "Lleva paraguas"
        temperatura > 30 -> "Lleva agua"
        temperatura < 10 -> "Lleva abrigo"
        else -> "Disfruta el día"
    }

    println(consejo)
}
```

```salida
Lleva paraguas
```

Es la forma idiomática en Kotlin de escribir una cadena de condiciones distintas entre sí. Se elige la **primera** que se cumple, igual que con `else if`.

> [!nota] Diferencia con Swift
>
> El `switch` de Swift siempre necesita un valor que comparar; para condiciones distintas entre sí, en Swift se usa una cadena de `if … else if`. El `when` sin argumento es una comodidad propia de Kotlin.

> [!resumen] En resumen
>
> `when (valor) { a -> … else -> … }` compara un valor con varias ramas y ejecuta la primera que coincide. Una rama puede tener varios valores separados por comas o un rango con `in` (`in 1..5`, `in 1..<5`). No hay caídas a la siguiente rama. Un `when` puede dar un valor (`val x = when …`), y entonces tiene que ser exhaustivo. Sin argumento, cada rama es una condición.

> [!ejercicio] Practica
>
> 1. Guarda un número de mes (1 a 12) e imprime su estación del año en el hemisferio norte usando varios valores por rama.
> 2. Clasifica una edad con rangos: 0 a 12 "Niñez", 13 a 17 "Adolescencia", 18 a 64 "Adultez", 65 o más "Vejez" (esta última con `else`).
> 3. Haz un mini menú: según un texto `"cafe"`, `"te"` o `"agua"`, guarda su precio con `val precio = when …` e imprímelo.
> 4. Reescribe el ejercicio de la temperatura de la lección "Varias condiciones" con un `when` sin argumento.

> [!nota] Esta lección en Swift
>
> [Elegir entre varios casos: switch](/cursos/swift/fundamentos/elegir-entre-varios-casos.html): la versión de Swift, con rangos `...` y `..<`.
