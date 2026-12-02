---
titulo: "Tipos de datos"
resumen: "Qué es un tipo, los cinco básicos de Kotlin (`Int`, `Double`, `Boolean`, `String` y `Char`), cómo los deduce Kotlin solo y cuándo escribirlos tú."
minutos: 11
orden: 2
---

En la lección de "Probar código al momento" preguntaste a Kotlin qué era cada dato y te contestó `Int`, `Double` o `String`. Eso es el **tipo** del dato. Todo dato en Kotlin tiene uno, y entenderlo es la llave del resto del curso.

## Qué es un tipo

El tipo dice **qué clase de dato es** y, por tanto, **qué se puede hacer con él**. Un número se puede multiplicar; un texto, no. Un texto se puede pasar a mayúsculas; un número, no. Kotlin necesita saber el tipo de cada dato para comprobar, antes de ejecutar nada, que todo lo que haces con él tiene sentido.

## Los cinco tipos básicos

| Tipo | Qué guarda | Ejemplos |
| --- | --- | --- |
| `Int` | Números enteros, positivos o negativos. | `42`, `-7`, `0` |
| `Double` | Números con decimales. | `3.14`, `-0.5`, `2.0` |
| `Boolean` | Verdadero o falso. Solo esos dos valores. | `true`, `false` |
| `String` | Texto, de cualquier longitud. Entre comillas dobles. | `"Hola"`, `""`, `"🤖"` |
| `Char` | Un único carácter. Entre comillas **simples**. | `'A'`, `'ñ'`, `'7'` |

```kotlin title="Tipos.kt"
fun main() {
    val edad = 31
    val altura = 1.68
    val tieneMascota = true
    val ciudad = "Monterrey"
    val inicial = 'E'

    println(edad::class.simpleName)
    println(altura::class.simpleName)
    println(tieneMascota::class.simpleName)
    println(ciudad::class.simpleName)
    println(inicial::class.simpleName)
}
```

```salida
Int
Double
Boolean
String
Char
```

`::class.simpleName` te dice el tipo de cualquier dato. Aunque en IntelliJ es más cómodo **pasar el ratón** por encima del nombre: la ficha que aparece te dice su tipo.

> [!nota] Comillas dobles y simples
>
> Ahora entiendes por qué en la primera lección te dije que en Kotlin las comillas simples "son para otra cosa": `'A'` es un `Char`, un solo carácter; `"A"` es un `String`, un texto que casualmente mide uno. No son intercambiables.

> [!nota] Los decimales llevan punto
>
> En Kotlin, como en casi todos los lenguajes, los decimales se escriben con **punto**, no con coma: `1.68`, no `1,68`. Y `2.0` es un `Double`, mientras que `2` es un `Int`: el punto decimal basta para cambiar el tipo.

## Kotlin deduce el tipo solo

Fíjate en que en ningún momento escribiste `Int` ni `String`: Kotlin lo **dedujo** mirando el valor. `31` no tiene decimales, así que es `Int`; `"Monterrey"` va entre comillas dobles, así que es `String`. A esto se le llama **inferencia de tipos**, y es la razón de que el código de Kotlin sea tan limpio.

## Escribir el tipo tú mismo

A veces quieres decirlo explícitamente. Se hace con dos puntos después del nombre:

```kotlin title="Anotaciones.kt"
fun main() {
    val precio: Double = 100.0
    val nombre: String = "Erwin"

    println(precio)
    println(nombre)
}
```

```salida
100.0
Erwin
```

A esa indicación se le llama **anotación de tipo**. Aquí sobra, porque Kotlin lo deduciría igual; no pasa nada por ponerla, pero el estilo de Kotlin es omitir lo evidente. La usarás cuando declares un dato sin darle valor todavía, y en las funciones, más adelante.

> [!aviso] `100` no es un `Double`
>
> En Kotlin, `val precio: Double = 100` **no compila**: `100` es un `Int`, y Kotlin no convierte un tipo en otro por su cuenta. Escribe `100.0`. Es más estricto que otros lenguajes a propósito, para que nunca te lleves sorpresas.

```kotlin title="Error.kt" falla
fun main() {
    val precio: Double = 100
}
```

```salida
Error.kt:2:24: error: initializer type mismatch: expected 'Double', actual 'Int'.
```

## Un dato no cambia de tipo

Una vez que un dato tiene un tipo, lo tiene para siempre. Una variable `Int` puede cambiar de **valor**, pero no de **tipo**:

```kotlin title="Error.kt" falla
fun main() {
    var edad = 31
    edad = "treinta y dos"
}
```

```salida
Error.kt:3:10: error: assignment type mismatch: actual type is 'String', but 'Int' was expected.
```

Esto se llama **tipado estático**, y es una de las mayores ayudas de Kotlin: te asegura que `edad` siempre será un número, en cualquier línea del programa, sin tener que comprobarlo.

## `Boolean`: verdadero o falso

`Boolean` (de *booleano*) parece el más aburrido, pero es el que hace que los programas tomen decisiones. Lo verás a fondo en el bloque de condiciones. De momento, quédate con que solo hay dos valores posibles, `true` y `false`, y que se escriben sin comillas.

## ¿Y otros tipos de números?

Existen más: `Long` (enteros enormes, se escriben con una `L` al final: `8_000_000_000L`), `Float` (decimales con menos precisión, con una `f`: `1.5f`), `Byte`, `Short`… Son para casos especiales. **Usa `Int` para enteros y `Double` para decimales**, salvo que tengas un motivo concreto. Verás `Long` de vez en cuando en Android, por ejemplo para fechas y tamaños de archivo.

> [!resumen] En resumen
>
> Cada dato tiene un tipo que dice qué es y qué se puede hacer con él. Los básicos son `Int`, `Double`, `Boolean`, `String` y `Char`. Kotlin deduce el tipo a partir del valor; puedes indicarlo con `: Tipo`. Kotlin no convierte tipos por su cuenta (`100` no es `100.0`), y un dato nunca cambia de tipo.

> [!ejercicio] Practica
>
> 1. Crea valores para tu peso, tu nombre, tu inicial (como `Char`) y si te gusta el café (`Boolean`). Imprime el tipo de cada uno con `::class.simpleName`.
> 2. Escribe `val a = 5` y `val b = 5.0`. Pasa el ratón por encima de cada uno en IntelliJ. ¿Por qué son distintos?
> 3. Escribe `val temperatura: Double = 25` y lee el error. Arréglalo.
> 4. Intenta guardar `"5"` (con comillas) en una variable que empezó siendo `Int`. Lee el error con atención.

> [!nota] Esta lección en Swift
>
> [Tipos de datos](/cursos/swift/fundamentos/tipos-de-datos.html): `Int`, `Double`, `Bool`, `String` y `Character`.
