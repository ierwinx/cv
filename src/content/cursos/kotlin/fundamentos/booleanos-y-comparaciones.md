---
titulo: "Booleanos y comparaciones"
resumen: "El tipo `Boolean`, los operadores que comparan (`==`, `!=`, `<`, `>`, `<=`, `>=`), cómo se comparan los textos y por qué todo esto es la base de las decisiones."
minutos: 9
orden: 8
---

Hasta ahora tus programas hacían siempre lo mismo, línea tras línea. Para que **decidan** (si la contraseña es correcta, entra; si no, avisa), primero necesitan poder hacerse preguntas de sí o no. Las respuestas a esas preguntas son del tipo `Boolean`.

## `Boolean`: verdadero o falso

Un `Boolean` solo puede valer `true` (verdadero) o `false` (falso), sin comillas:

```kotlin title="Booleanos.kt"
fun main() {
    val esMayorDeEdad = true
    var sesionIniciada = false

    println(esMayorDeEdad)
    println(sesionIniciada)

    sesionIniciada = !sesionIniciada
    println(sesionIniciada)
}
```

```salida
true
false
true
```

`!` delante de un `Boolean` le da la vuelta: si era `true` da `false`, y al revés. Guardándolo en la misma variable, como en el ejemplo, tienes un interruptor: modo oscuro, sonido, favoritos.

Fíjate en los nombres: `esMayorDeEdad`, `sesionIniciada`, `tieneMascota`. Un buen nombre para un `Boolean` se lee como una pregunta de sí o no. Muchos empiezan por `es`, `esta`, `tiene` o `puede`.

## Comparar valores

La mayoría de los `Boolean` no se escriben a mano: salen de **comparar** dos valores.

| Operador | Pregunta | Ejemplo | Resultado |
| --- | --- | --- | --- |
| `==` | ¿Son iguales? | `5 == 5` | `true` |
| `!=` | ¿Son distintos? | `5 != 5` | `false` |
| `<` | ¿Es menor? | `3 < 5` | `true` |
| `>` | ¿Es mayor? | `3 > 5` | `false` |
| `<=` | ¿Es menor o igual? | `5 <= 5` | `true` |
| `>=` | ¿Es mayor o igual? | `4 >= 5` | `false` |

```kotlin title="Comparar.kt"
fun main() {
    val edad = 17
    val precio = 120.0
    val presupuesto = 100.0

    val puedeVotar = edad >= 18
    val alcanza = precio <= presupuesto

    println("¿Puede votar? $puedeVotar")
    println("¿Le alcanza? $alcanza")
    println("¿Tiene 17? ${edad == 17}")
}
```

```salida
¿Puede votar? false
¿Le alcanza? false
¿Tiene 17? true
```

> [!aviso] `=` no es `==`
>
> Un solo `=` **guarda** un valor: `edad = 18`. Dos `==` **preguntan** si son iguales: `edad == 18`. Confundirlos es el error más clásico de la programación. Por suerte, Kotlin casi siempre te avisa si los cruzas.

## Comparar textos

`==` y `!=` funcionan con textos, y comparan **todo el contenido**, letra por letra:

```kotlin title="Textos.kt"
fun main() {
    val clave = "Kotlin2"

    println(clave == "Kotlin2")
    println(clave == "kotlin2")
    println(clave.equals("kotlin2", ignoreCase = true))
}
```

```salida
true
false
true
```

Las mayúsculas cuentan: `"Kotlin2"` y `"kotlin2"` son distintos. Si quieres comparar sin distinguirlas, usa `equals` con `ignoreCase = true`, como en la tercera línea.

> [!nota] ¿Y `===`?
>
> Kotlin tiene también un operador de tres iguales, `===`. No compara el contenido, sino si los dos nombres apuntan **al mismo objeto en memoria**. Para comparar textos, números y casi todo lo demás, usa siempre `==`. Cuando `===` tenga sentido, en el módulo de objetos, te lo diremos.

`<` y `>` también funcionan con textos y siguen el orden alfabético, con una sorpresa:

```kotlin title="Orden.kt"
fun main() {
    println("abeja" < "zorro")
    println("Zorro" < "abeja")
}
```

```salida
true
true
```

Las **mayúsculas van antes que todas las minúsculas**, porque se ordenan por su código interno, no como en un diccionario. Cuando ordenes nombres, más adelante, verás cómo hacerlo como lo haría una persona.

## Comparar distintos tipos

Kotlin solo compara con `==` valores de tipos compatibles. `5 == "5"` no compila, porque un número y un texto nunca son "iguales": son cosas distintas. Si necesitas compararlos, convierte uno al tipo del otro, como aprendiste en la lección de conversiones.

> [!resumen] En resumen
>
> `Boolean` vale `true` o `false`; `!` le da la vuelta. Los operadores `==`, `!=`, `<`, `>`, `<=` y `>=` comparan dos valores y dan un `Boolean`. Con textos, comparan letra por letra y las mayúsculas cuentan (y van antes que las minúsculas); `equals(…, ignoreCase = true)` las ignora. No confundas `=` (guardar) con `==` (comparar).

> [!ejercicio] Practica
>
> 1. Guarda tu edad y crea un `Boolean` que diga si tienes más de 25 años.
> 2. Un producto cuesta 349 y tienes 400. Crea `alcanza` y `sobranMasDeCincuenta`.
> 3. Compara `"México"` con `"mexico"` ignorando mayúsculas. ¿Por qué siguen sin ser iguales? (Pista: mira la `é`).
> 4. Crea `var musicaActiva = true`, apágala con `!`, imprímela, y vuelve a encenderla.

> [!nota] Esta lección en Swift
>
> [Booleanos y comparaciones](/cursos/swift/fundamentos/booleanos-y-comparaciones.html): `Bool`, los mismos operadores y `.toggle()`.
