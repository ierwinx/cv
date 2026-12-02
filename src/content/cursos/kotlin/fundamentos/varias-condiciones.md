---
titulo: "Varias condiciones: else if"
resumen: "Elegir entre más de dos caminos con `else if`, por qué importa el orden, condiciones anidadas y cómo usar `if` para dar un valor."
minutos: 11
orden: 10
---

Con `if` y `else` eliges entre dos caminos. Pero muchas decisiones tienen más: una calificación puede ser excelente, buena, suficiente o reprobatoria.

## `else if`: más caminos

```kotlin title="Calificacion.kt"
fun main() {
    val nota = 8

    if (nota >= 9) {
        println("Excelente")
    } else if (nota >= 7) {
        println("Bien")
    } else if (nota >= 6) {
        println("Suficiente")
    } else {
        println("Reprobado")
    }
}
```

```salida
Bien
```

Kotlin comprueba las condiciones **de arriba abajo** y ejecuta el bloque de la **primera** que sea `true`. En cuanto encuentra una, se salta todas las demás, aunque también se cumplan. Si ninguna se cumple, ejecuta el `else` final (que es opcional: sin él, simplemente no se hace nada).

Con `nota = 8`: ¿`8 >= 9`? No. ¿`8 >= 7`? Sí → imprime "Bien" y termina. Nunca llega a preguntar si `8 >= 6`, aunque también sea cierto.

## El orden importa

Fíjate en qué pasa si pones las condiciones al revés:

```kotlin title="OrdenMal.kt"
fun main() {
    val nota = 10

    if (nota >= 6) {
        println("Suficiente")
    } else if (nota >= 7) {
        println("Bien")
    } else if (nota >= 9) {
        println("Excelente")
    }
}
```

```salida
Suficiente
```

¡Un 10 sale como "Suficiente"! La primera condición, `10 >= 6`, ya se cumple, y las otras nunca se miran. Cuando las condiciones se solapan, **ve de la más exigente a la menos exigente**.

> [!consejo] Prueba los bordes
>
> Cuando escribas una cadena de `else if`, prueba el programa con los valores frontera: aquí, 9, 8, 7, 6 y 5. Los errores casi siempre están en los bordes, en si era `>` o `>=`.

## Condiciones anidadas

Dentro de un bloque puede ir cualquier código, también otro `if`:

```kotlin title="Anidado.kt"
fun main() {
    val edad = 20
    val tieneEntrada = false

    if (edad >= 18) {
        if (tieneEntrada) {
            println("Adelante, disfruta el concierto.")
        } else {
            println("Necesitas comprar una entrada.")
        }
    } else {
        println("Lo siento, es solo para mayores de edad.")
    }
}
```

```salida
Necesitas comprar una entrada.
```

Anidar es útil cuando la segunda pregunta solo tiene sentido si la primera se cumplió. Pero cada nivel añade sangría y complica la lectura: con más de dos o tres niveles, el código se vuelve difícil de seguir. En la lección siguiente verás cómo los operadores lógicos ayudan a aplanarlo.

## `if` para dar un valor

Muchas veces usas un `if` solo para decidir **qué valor** guardar:

```kotlin title="ValorLargo.kt"
fun main() {
    val nota = 8
    val resultado: String

    if (nota >= 6) {
        resultado = "Aprobado"
    } else {
        resultado = "Reprobado"
    }

    println(resultado)
}
```

```salida
Aprobado
```

Funciona, y fíjate en un detalle: `resultado` es un `val` declarado sin valor, y Kotlin te deja darle valor **una sola vez** dentro del `if`, porque comprueba que cada camino lo asigna exactamente una vez.

Pero hay una forma más directa. En Kotlin, un `if` puede **producir un valor** que guardas directamente:

```kotlin title="ValorCorto.kt"
fun main() {
    val nota = 8
    val resultado = if (nota >= 6) "Aprobado" else "Reprobado"

    println(resultado)
}
```

```salida
Aprobado
```

Se lee como una frase: "resultado es, si la nota es al menos 6, Aprobado; si no, Reprobado". Las reglas: tiene que haber un `else` (si no, ¿qué valor tendría `resultado` cuando no se cumple?), y si los caminos dan tipos distintos, el resultado será de un tipo más general que probablemente no quieres. También funciona con `else if`, y con llaves cuando cada camino necesita varias líneas: en ese caso, el valor es **la última línea** del bloque.

> [!nota] Kotlin no tiene operador ternario
>
> En otros lenguajes (Swift, Java, JavaScript) existe `condición ? a : b`. Kotlin no lo tiene, a propósito: su `if` ya puede dar un valor, así que no hace falta una segunda forma de escribir lo mismo.

> [!resumen] En resumen
>
> `else if` añade más caminos; Kotlin elige el **primero** cuya condición se cumpla, así que ordena de lo más exigente a lo menos. Puedes anidar `if` dentro de otros, pero con moderación. Un `if … else` puede producir un valor directamente: `val x = if (c) a else b`.

> [!ejercicio] Practica
>
> 1. Clasifica una temperatura: menos de 10 "Frío", de 10 a 24 "Templado", 25 o más "Calor". Pruébalo con 9, 10, 24 y 25.
> 2. Calcula el precio de un boleto de cine: menores de 12, 50; mayores de 65, 45; el resto, 90. Usa `val precio = if …`.
> 3. Un año es bisiesto si es divisible entre 4, salvo que sea divisible entre 100, salvo que sea divisible entre 400. Escríbelo con `if` anidados y prueba con 2024, 1900 y 2000.
> 4. Reescribe el ejemplo de la calificación con `val mensaje = if … else if …` e imprime el mensaje.

> [!nota] Esta lección en Swift
>
> [Varias condiciones: else if](/cursos/swift/fundamentos/varias-condiciones.html): lo mismo, con `if` como expresión y el operador ternario.
