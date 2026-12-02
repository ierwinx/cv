---
titulo: "Conversiones entre tipos"
resumen: "Pasar de `Int` a `Double` y al revés, redondear, convertir números en texto y convertir texto en número, que puede fallar."
minutos: 10
orden: 6
---

Ya sabes que Kotlin no convierte un tipo en otro por su cuenta al guardar un valor. Esta lección te enseña a hacerlo tú, de forma explícita.

## La forma general: `.toTipo()`

Para convertir un valor a otro tipo, usa el método `to` seguido del tipo de destino:

```kotlin title="Convertir.kt"
fun main() {
    val personas = 3
    val precio: Double = personas.toDouble()

    println(precio)
}
```

```salida
3.0
```

`personas.toDouble()` no cambia `personas`, que sigue siendo un `Int`: crea un `Double` nuevo con el mismo valor (`3.0`). Es lo que necesitas cuando quieres **guardar** un entero en algo que debe ser `Double`.

## De `Double` a `Int`: cuidado, se corta

```kotlin title="Cortar.kt"
fun main() {
    println(3.99.toInt())
    println((-3.99).toInt())
}
```

```salida
3
-3
```

`3.99.toInt()` da `3`, no `4`. Al convertir a entero, **la parte decimal se descarta**, igual que en la división entera. Si lo que quieres es redondear, usa `roundToInt()`:

```kotlin title="Redondear.kt"
import kotlin.math.roundToInt

fun main() {
    val nota = 8.6

    println(nota.roundToInt())
    println(7.5.roundToInt())
}
```

```salida
9
8
```

`roundToInt()` redondea al entero más cercano (y los `.5` hacia arriba) y da directamente un `Int`. Viene de `kotlin.math`, por eso el `import`.

## De número a texto

Hay dos formas, y ya conoces la mejor:

```kotlin title="ATexto.kt"
fun main() {
    val edad = 31

    val texto1 = edad.toString()
    val texto2 = "$edad"

    println(texto1 + " años")
    println(texto2 + " años")
}
```

```salida
31 años
31 años
```

`toString()` es la conversión explícita, y la tiene **cualquier** valor de Kotlin. La plantilla hace lo mismo y además te deja añadir texto alrededor. En la práctica usarás casi siempre la plantilla, y `toString()` cuando necesites el número como texto suelto.

## De texto a número: puede fallar

Convertir `"42"` en el número `42` parece fácil, pero ¿qué debería pasar con `"hola"`? ¿O con `"cuarenta y dos"`? No hay ningún número que tenga sentido. Kotlin tiene dos versiones de la conversión, y la diferencia importa:

```kotlin title="DeTexto.kt"
fun main() {
    println("42".toInt())
    println("42".toIntOrNull())
    println("hola".toIntOrNull())
}
```

```salida
42
42
null
```

- `toIntOrNull()` intenta convertir y, si no puede, devuelve **`null`**: un valor especial que significa "nada", "no hay valor".
- `toInt()` intenta convertir y, si no puede, **detiene el programa**:

```kotlin title="Falla.kt"
fun main() {
    println("hola".toInt())
}
```

```salida
Exception in thread "main" java.lang.NumberFormatException: For input string: "hola"
	at java.base/java.lang.NumberFormatException.forInputString(NumberFormatException.java:67)
	at java.base/java.lang.Integer.parseInt(Integer.java:662)
	at java.base/java.lang.Integer.parseInt(Integer.java:778)
	at FallaKt.main(Falla.kt:2)
	at FallaKt.main(Falla.kt)
```

Como aprendiste en la lección de errores, busca la primera línea `at` con tu archivo: `Falla.kt:2`. El texto `"hola"` no tiene formato de número (*NumberFormatException*).

**Usa siempre `toIntOrNull()` cuando el texto venga de fuera** (lo escribe una persona, viene de un archivo o de internet): nunca puedes estar seguro de qué contiene. Y para decidir qué hacer cuando sale `null`, existe el operador `?:`:

```kotlin title="ValorPorDefecto.kt"
fun main() {
    val bien = "42".toIntOrNull() ?: 0
    val mal = "hola".toIntOrNull() ?: 0

    println(bien)
    println(mal)
}
```

```salida
42
0
```

`?: 0` significa "y si es `null`, usa `0`". Ese `null` y los tipos que pueden tenerlo son una de las ideas más importantes de Kotlin, y tienen su propio bloque de lecciones después de las condiciones, porque para manejarlos bien necesitas `if`.

## Tabla de conversiones

| De | A | Cómo | Ojo |
| --- | --- | --- | --- |
| `Int` | `Double` | `n.toDouble()` | Siempre funciona. |
| `Double` | `Int` | `d.toInt()` | Corta los decimales. Usa `roundToInt()` para redondear. |
| Cualquier cosa | `String` | `x.toString()` o `"$x"` | Siempre funciona. |
| `String` | `Int` o `Double` | `t.toIntOrNull()`, `t.toDoubleOrNull()` | Puede fallar: da `null`. |
| `String` | `Int` o `Double` | `t.toInt()`, `t.toDouble()` | Si falla, detiene el programa. Solo si estás seguro. |

> [!resumen] En resumen
>
> Las conversiones en Kotlin son explícitas: `toDouble()`, `toInt()`, `toString()`. De `Double` a `Int` se cortan los decimales; `roundToInt()` redondea. De texto a número la conversión puede fallar: `toIntOrNull()` devuelve `null` en ese caso, y `?:` te deja poner un valor por defecto. Evita `toInt()` con textos que no controlas.

> [!ejercicio] Practica
>
> 1. Tienes `val minutos = 135`. Calcula las horas con decimales (`2.25`) dividiendo entre `60.0`.
> 2. Convierte `4.7` a `Int` cortando y redondeando, e imprime los dos resultados.
> 3. Calcula el 15 % de propina de una cuenta de `847` pesos y muéstrala redondeada a pesos enteros.
> 4. Convierte `"2026"` a `Int` con `toIntOrNull() ?: 0`, súmale 1 e imprime el resultado. Haz lo mismo con `"dos mil"`.

> [!nota] Esta lección en Swift
>
> [Conversiones entre tipos](/cursos/swift/fundamentos/conversiones-entre-tipos.html): `Double(n)`, `Int(d)` e `Int("42")`, que da un opcional.
