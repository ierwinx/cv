---
titulo: "Operadores lógicos"
resumen: "Combinar condiciones con `&&` (y), `||` (o) y `!` (no), en qué orden se evalúan y cómo aplanar `if` anidados."
minutos: 10
orden: 11
---

Muchas decisiones dependen de varias cosas a la vez: "puedes entrar si eres mayor de edad **y** tienes entrada", "hay descuento si es martes **o** eres estudiante". Para eso están los operadores lógicos.

## Los tres operadores

| Operador | Se lee | Da `true` cuando… |
| --- | --- | --- |
| `a && b` | a **y** b | las dos son `true`. |
| `a \|\| b` | a **o** b | al menos una es `true`. |
| `!a` | **no** a | `a` es `false`. |

```kotlin title="Logicos.kt"
fun main() {
    val edad = 20
    val tieneEntrada = true
    val esEstudiante = false
    val esMartes = true

    println(edad >= 18 && tieneEntrada)
    println(esEstudiante || esMartes)
    println(!tieneEntrada)
}
```

```salida
true
true
false
```

## `&&`: las dos

Con `&&` la condición completa solo es cierta si **todas** sus partes lo son. Es la forma de aplanar el ejemplo del concierto de la lección anterior:

```kotlin title="Concierto.kt"
fun main() {
    val edad = 20
    val tieneEntrada = true

    if (edad >= 18 && tieneEntrada) {
        println("Adelante, disfruta el concierto.")
    } else {
        println("No puedes pasar.")
    }
}
```

```salida
Adelante, disfruta el concierto.
```

Más corto que dos `if` anidados, aunque con una diferencia: el mensaje del `else` ya no distingue *por qué* no puede pasar. Elige la forma según lo que necesites comunicar.

## `||`: al menos una

```kotlin title="Descuento.kt"
fun main() {
    val esEstudiante = false
    val esMartes = true
    var precio = 90

    if (esEstudiante || esMartes) {
        precio = 60
    }

    println("Boleto: $precio")
}
```

```salida
Boleto: 60
```

`||` es un "o" **inclusivo**: si se cumplen las dos, también es `true`. Un estudiante que va en martes paga 60, igual.

## `!`: lo contrario

`!` va pegado delante de un `Boolean` y lo invierte. Es útil para preguntar por lo que *no* pasa:

```kotlin title="No.kt"
fun main() {
    val sesionIniciada = false

    if (!sesionIniciada) {
        println("Inicia sesión para continuar.")
    }
}
```

```salida
Inicia sesión para continuar.
```

## Comprobar si algo está en un rango

Un caso muy habitual: ¿está un número entre dos valores?

```kotlin title="Rango.kt"
fun main() {
    val hora = 14

    if (hora >= 9 && hora < 18) {
        println("La tienda está abierta.")
    }
}
```

```salida
La tienda está abierta.
```

En matemáticas escribirías `9 ≤ hora < 18`, pero aquí hay que hacer las dos comparaciones por separado y unirlas con `&&`. (En la lección de `when` verás una forma más elegante con rangos, y IntelliJ incluso te la sugerirá.)

## El orden de evaluación

Cuando mezclas `&&` y `||`, **`&&` se evalúa antes**, igual que la multiplicación antes que la suma. Como eso es fácil de olvidar, **usa paréntesis** siempre que mezcles los dos:

```kotlin title="Parentesis.kt"
fun main() {
    val esVip = false
    val edad = 25
    val tieneEntrada = false

    val puedePasar = esVip || (edad >= 18 && tieneEntrada)
    println(puedePasar)
}
```

```salida
false
```

"Puede pasar si es VIP, **o** si es mayor de edad **y** tiene entrada". Los paréntesis hacen que se lea sin dudas.

## Atajo: Kotlin deja de mirar cuando ya sabe

Kotlin evalúa de izquierda a derecha y **se detiene en cuanto conoce el resultado**:

- En `a && b`, si `a` es `false`, el resultado ya es `false`: `b` ni se mira.
- En `a || b`, si `a` es `true`, el resultado ya es `true`: `b` ni se mira.

Esto se llama **evaluación en cortocircuito**, y permite escribir condiciones como `divisor != 0 && total / divisor > 10` sin miedo: si el divisor es cero, la división nunca llega a hacerse.

> [!consejo] Da nombre a las condiciones largas
>
> Si una condición ocupa media línea, guárdala en un valor con un buen nombre:
>
> ```kotlin
> val esHorarioLaboral = hora >= 9 && hora < 18
> val esDiaLaboral = !esFinDeSemana
>
> if (esHorarioLaboral && esDiaLaboral) {
>     println("Te atendemos ahora.")
> }
> ```
>
> El `if` se lee como una frase, y cada parte se entiende por separado.

> [!resumen] En resumen
>
> `&&` (y) exige que se cumplan todas las condiciones; `||` (o) que se cumpla al menos una; `!` (no) invierte un `Boolean`. `&&` se evalúa antes que `||`: usa paréntesis al mezclarlos. Kotlin deja de evaluar en cuanto conoce el resultado. Dar nombre a las condiciones largas hace el código mucho más legible.

> [!ejercicio] Practica
>
> 1. Un usuario puede publicar si tiene la sesión iniciada y su cuenta no está bloqueada. Escríbelo con dos `Boolean`.
> 2. Hay envío gratis si la compra es mayor de 500 **o** el cliente es premium. Pruébalo con varias combinaciones.
> 3. Comprueba si un año es bisiesto en **una sola condición**: divisible entre 4 y no entre 100, o divisible entre 400.
> 4. Escribe una condición que diga si una temperatura está **fuera** del rango cómodo (de 18 a 26) de dos formas: con `||` y con `!` delante de un `&&`.

> [!nota] Esta lección en Swift
>
> [Operadores lógicos](/cursos/swift/fundamentos/operadores-logicos.html): los mismos `&&`, `||` y `!`.
