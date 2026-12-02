---
titulo: "Números y operaciones"
resumen: "Sumar, restar, multiplicar y dividir; la división entera y el resto; cómo combina Kotlin `Int` y `Double`; operadores como `+=` y qué pasa cuando un número no cabe."
minutos: 12
orden: 3
---

Calcular es lo primero que se le pide a una computadora. Las operaciones básicas en Kotlin son las que esperas, con un par de detalles que conviene conocer desde el principio.

## Las operaciones básicas

| Operador | Operación | Ejemplo | Resultado |
| --- | --- | --- | --- |
| `+` | Suma | `7 + 2` | `9` |
| `-` | Resta | `7 - 2` | `5` |
| `*` | Multiplicación | `7 * 2` | `14` |
| `/` | División | `7 / 2` | `3` |
| `%` | Resto de la división | `7 % 2` | `1` |

```kotlin title="Cuentas.kt"
fun main() {
    val precio = 250
    val cantidad = 3
    val total = precio * cantidad

    println("Total: " + total)
    println("Por persona, entre 4: " + total / 4)
    println("Sobran: " + total % 4)
}
```

```salida
Total: 750
Por persona, entre 4: 187
Sobran: 2
```

> [!nota] ¿Por qué aquí no hacen falta paréntesis?
>
> En "Tu primer programa" escribiste `"2 + 2 = " + (2 + 2)` con paréntesis. Aquí no hacen falta porque `/` y `%` se calculan **antes** que `+`, así que primero se divide y después se pega al texto. Con una suma sí los necesitas: sin ellos, `"Total: " + 1 + 2` pegaría el `1` y luego el `2`, y daría `Total: 12`.

## La división entera

`7 / 2` da `3`, no `3.5`. Ya lo viste en la lección de tu primer proyecto: **cuando divides dos `Int`, el resultado es un `Int`**, y la parte decimal se descarta (no se redondea: se corta). Si quieres decimales, al menos uno de los números tiene que ser `Double`:

```kotlin title="Division.kt"
fun main() {
    println(7 / 2)
    println(7.0 / 2)
    println(7 / 2.0)
}
```

```salida
3
3.5
3.5
```

## El resto: `%`

`%` da lo que sobra de una división entera. `17 % 5` es `2`, porque 17 entre 5 cabe 3 veces (15) y sobran 2. Parece poco útil, pero lo usarás mucho:

- **Saber si un número es par**: si `numero % 2` es `0`, es par.
- **Repartir en grupos**: 750 entre 4 personas son 187 cada una, y sobran `750 % 4`, es decir, 2.
- **Dar la vuelta**: las horas de un reloj van de 0 a 23; `(hora + 5) % 24` suma cinco horas sin pasarse de 23.

## Operar con `Int` y `Double` juntos

Kotlin no convierte un tipo en otro cuando **guardas** un valor (viste que `val precio: Double = 100` no compila), pero sí deja **operar** un `Int` con un `Double`. El resultado es un `Double`:

```kotlin title="Mezcla.kt"
fun main() {
    val personas = 3
    val precio = 99.5
    println(personas * precio)
}
```

```salida
298.5
```

> [!nota] Diferencia con Swift
>
> Si sigues los dos cursos, fíjate: en Swift esta misma multiplicación **no compila**, y hay que escribir `Double(personas) * precio`. Kotlin considera que operar un entero con un decimal es lo bastante claro como para permitirlo.

## Los decimales no son exactos

```kotlin title="Decimales.kt"
fun main() {
    println(0.1 + 0.2)
    println(45.0 * 1.16)
}
```

```salida
0.30000000000000004
52.199999999999996
```

No es un error de Kotlin: la computadora guarda los `Double` en binario, y la mayoría de los decimales (como `0.1`) no tienen una representación binaria exacta, igual que 1/3 no la tiene en decimal (0,3333…). La diferencia es minúscula, pero existe. Dos consecuencias prácticas:

- Para **mostrar** un decimal, redondéalo (lo verás en la lección de conversiones y, con más formato, en el módulo de apps).
- Para **dinero**, no uses `Double`: guarda los centavos en un `Int` (`4500` en vez de `45.00`) o usa el tipo `BigDecimal`, que verás cuando lo necesites.

## El orden de las operaciones

Como en matemáticas: primero multiplicaciones y divisiones, después sumas y restas. Usa paréntesis para cambiar el orden, y también cuando no lo cambien pero ayuden a leer:

```kotlin title="Orden.kt"
fun main() {
    println(2 + 3 * 4)
    println((2 + 3) * 4)
}
```

```salida
14
20
```

## Operar y guardar a la vez

Cambiar una variable a partir de su propio valor es tan habitual que tiene atajos:

| Atajo | Equivale a |
| --- | --- |
| `puntos += 10` | `puntos = puntos + 10` |
| `puntos -= 3` | `puntos = puntos - 3` |
| `puntos *= 2` | `puntos = puntos * 2` |
| `puntos /= 2` | `puntos = puntos / 2` |
| `puntos++` | `puntos = puntos + 1` |
| `puntos--` | `puntos = puntos - 1` |

```kotlin title="Atajos.kt"
fun main() {
    var puntos = 100
    puntos += 10
    puntos *= 2
    puntos++
    println(puntos)
}
```

```salida
221
```

> [!consejo] `++` en su propia línea
>
> `++` y `--` existen en Kotlin, pero úsalos solos, en su propia línea, como en el ejemplo. Metidos dentro de otras expresiones (`println(puntos++)`) hacen cosas sutiles que confunden hasta a gente con experiencia.

## Números grandes y legibles

Puedes poner guiones bajos dentro de un número para que se lea mejor; Kotlin los ignora:

```kotlin title="Grandes.kt"
fun main() {
    val poblacion = 8_200_000_000
    println(poblacion)
    println(poblacion::class.simpleName)
}
```

```salida
8200000000
Long
```

¿`Long`? Ese número no cabe en un `Int`, así que Kotlin elige solo un `Long`, el tipo de los enteros grandes.

## Cuando un número no cabe

En Kotlin, un `Int` llega hasta `Int.MAX_VALUE`: 2 147 483 647, poco más de dos mil millones. ¿Qué pasa si te pasas?

```kotlin title="Desbordar.kt"
fun main() {
    var grande = Int.MAX_VALUE
    println(grande)
    grande += 1
    println(grande)
}
```

```salida
2147483647
-2147483648
```

**Da la vuelta** y aparece el número más negativo posible, sin ningún error ni aviso. Esto se llama *desbordamiento* (*overflow*), y es una trampa clásica. Si trabajas con cantidades que puedan acercarse a los dos mil millones (bytes de un archivo, milisegundos, dinero en centavos), usa `Long`, que llega hasta más de nueve trillones.

> [!nota] Diferencia con Swift
>
> En Swift, el mismo desbordamiento **detiene el programa** en vez de dar la vuelta. Dos filosofías: Kotlin hace lo que hace Java (y la propia máquina); Swift prefiere parar a seguir con un número equivocado.

## Algunas funciones útiles

```kotlin title="Funciones.kt"
import kotlin.math.abs
import kotlin.math.sqrt

fun main() {
    println(abs(-8))
    println(maxOf(3, 9))
    println(minOf(3, 9))
    println(sqrt(16.0))
}
```

```salida
8
9
3
4.0
```

`abs` da el valor absoluto (el número sin signo), `maxOf` y `minOf` el mayor y el menor, y `sqrt` la raíz cuadrada. Las líneas `import` del principio traen `abs` y `sqrt` de la biblioteca matemática de Kotlin (`kotlin.math`). IntelliJ las añade solas cuando escribes la función y aceptas su sugerencia.

> [!resumen] En resumen
>
> Kotlin tiene `+`, `-`, `*`, `/` y `%`. Entre dos `Int`, `/` da un entero y descarta los decimales. Operar un `Int` con un `Double` da un `Double`. `+=`, `-=`, `*=`, `/=`, `++` y `--` operan y guardan a la vez. Un `Int` que se desborda da la vuelta sin avisar: para cantidades grandes, usa `Long`.

> [!ejercicio] Practica
>
> 1. Calcula cuántos segundos tiene un día, guardando primero horas, minutos y segundos en valores.
> 2. Tienes 1 000 pesos y cada boleto cuesta 135. Calcula cuántos boletos puedes comprar y cuánto te sobra.
> 3. Calcula la media de tres notas `Int` (8, 9 y 7) **con decimales**. Pista: suma las tres y divide entre `3.0`.
> 4. Crea `var saldo = 500` y aplica, con atajos, un depósito de 200, un retiro de 50 y duplica el resultado.
> 5. Comprueba con `%` si 2026 es par.

> [!nota] Esta lección en Swift
>
> [Números y operaciones](/cursos/swift/fundamentos/numeros-y-operaciones.html): las mismas cuentas, con un Swift más estricto al mezclar tipos.
