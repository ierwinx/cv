---
titulo: "Métodos de cadenas"
resumen: "Mayúsculas y minúsculas, buscar dentro de un texto, reemplazar, recortar espacios, quedarte con un trozo, acceder a una letra y encadenar varias operaciones."
minutos: 12
orden: 5
---

Un `String` no es solo un texto guardado: trae consigo un montón de operaciones listas para usar. A esas operaciones se las llama **métodos** (o funciones del tipo), y se usan con un punto: `texto.metodo()`.

## Qué es un método

Ya usaste dos cosas con punto: `palabra.length` e `vacio.isEmpty()`. La primera es una **propiedad**, un dato que el texto ya sabe de sí mismo. La segunda es un **método**: hace un trabajo, y por eso lleva paréntesis, como las funciones:

```kotlin title="Metodos.kt"
fun main() {
    val saludo = "Hola, Mundo"

    println(saludo.uppercase())
    println(saludo.lowercase())
    println(saludo)
}
```

```salida
HOLA, MUNDO
hola, mundo
Hola, Mundo
```

Fíjate en la última línea: `saludo` **no ha cambiado**. Los métodos de texto no modifican el original; te **devuelven uno nuevo**. Si quieres conservar el resultado, guárdalo: `val gritando = saludo.uppercase()`.

> [!aviso] `toUpperCase()` está obsoleto
>
> En tutoriales antiguos verás `toUpperCase()` y `toLowerCase()`. Están **desaprobados** desde Kotlin 1.5: usa `uppercase()` y `lowercase()`. IntelliJ tacha los métodos obsoletos con una raya horizontal; si ves una, busca la alternativa.

## Preguntar cosas a un texto

Estos métodos responden con un `Boolean`, `true` o `false`:

```kotlin title="Preguntas.kt"
fun main() {
    val correo = "ana@ejemplo.com"

    println(correo.contains("@"))
    println(correo.startsWith("ana"))
    println(correo.endsWith(".mx"))
}
```

```salida
true
true
false
```

| Método | Pregunta |
| --- | --- |
| `contains(x)` | ¿Aparece `x` en algún sitio del texto? |
| `startsWith(x)` | ¿Empieza por `x`? |
| `endsWith(x)` | ¿Termina en `x`? |

Todos distinguen mayúsculas de minúsculas: `"Hola".contains("hola")` es `false`. Cuando no quieras distinguirlas, añade `ignoreCase = true`: `"Hola".contains("hola", ignoreCase = true)` es `true`.

## Reemplazar

```kotlin title="Reemplazar.kt"
fun main() {
    val frase = "Me gusta el té. El té verde."
    println(frase.replace("té", "café"))
}
```

```salida
Me gusta el café. El café verde.
```

`replace` cambia **todas** las apariciones. Otra vez, `frase` sigue igual; el resultado es un texto nuevo.

## Quitar espacios de los extremos

Cuando un texto viene de fuera (lo escribe una persona, viene de un archivo), suele traer espacios o saltos de línea de más al principio o al final. Para quitarlos:

```kotlin title="Recortar.kt"
fun main() {
    val escrito = "   ana@ejemplo.com  "
    val limpio = escrito.trim()

    println("[$escrito]")
    println("[$limpio]")
}
```

```salida
[   ana@ejemplo.com  ]
[ana@ejemplo.com]
```

Los corchetes del `println` son solo para que se vean dónde empiezan y acaban los espacios.

## Quedarte con un trozo

```kotlin title="Trozos.kt"
fun main() {
    val palabra = "murciélago"

    println(palabra.take(3))
    println(palabra.takeLast(4))
    println(palabra.reversed())
    println("ja".repeat(3))
}
```

```salida
mur
lago
ogaléicrum
jajaja
```

| Método | Qué devuelve |
| --- | --- |
| `take(n)` | Los primeros `n` caracteres. |
| `takeLast(n)` | Los últimos `n` caracteres. |
| `reversed()` | Los caracteres al revés. |
| `repeat(n)` | El texto repetido `n` veces. |

## Una letra concreta

En Kotlin puedes pedir el carácter de una posición con corchetes. **Las posiciones empiezan en 0**, no en 1:

```kotlin title="Posiciones.kt"
fun main() {
    val palabra = "murciélago"

    println(palabra[0])
    println(palabra[3])
    println(palabra[palabra.length - 1])
}
```

```salida
m
c
o
```

La primera letra es la posición `0`, así que la última es `length - 1`. Si pides una posición que no existe (`palabra[50]`), el programa se detiene con una excepción, como viste en la lección de errores. El resultado de `palabra[0]` es un `Char`, no un `String`.

> [!nota] Diferencia con Swift
>
> En Swift no se puede escribir `palabra[3]` con un número: hay que usar `prefix`, `suffix` u otras herramientas. Kotlin sí lo permite porque guarda el texto de forma que saltar a una posición es instantáneo.

## Encadenar métodos

Como cada método devuelve un texto nuevo, puedes aplicar otro método sobre el resultado, uno detrás de otro:

```kotlin title="Cadena.kt"
fun main() {
    val escrito = "   Ana@Ejemplo.COM "
    val normalizado = escrito
        .trim()
        .lowercase()

    println(normalizado)
}
```

```salida
ana@ejemplo.com
```

Se lee de arriba abajo: quita los espacios, luego pasa a minúsculas. Cuando la cadena es larga, poner cada método en su propia línea, empezando por el punto, la hace mucho más legible.

> [!consejo] Descubre métodos con el autocompletado
>
> En IntelliJ, escribe el nombre de un texto seguido de un punto y espera: aparece la lista de todo lo que puedes hacer con él. Escribe unas letras (`upp`, `rep`, `sta`) para filtrar. Es la forma más rápida de descubrir métodos que no conoces.

> [!resumen] En resumen
>
> Los métodos son operaciones que trae un tipo, y se usan con un punto. Los de `String` nunca cambian el original: devuelven un texto nuevo. `uppercase`, `lowercase`, `contains`, `startsWith`, `endsWith`, `replace`, `trim`, `take`, `takeLast`, `reversed` y `repeat` son los que más usarás. Con `texto[i]` obtienes el carácter de la posición `i`, contando desde 0. Puedes encadenar métodos uno tras otro.

> [!ejercicio] Practica
>
> 1. Guarda tu nombre completo y muéstralo en mayúsculas y en minúsculas.
> 2. Comprueba si una URL empieza por `"https"` y si termina en `".com"`.
> 3. Toma la frase `"Kotlin es difícil"` y reemplaza `"difícil"` por `"divertido"`.
> 4. Un usuario escribió `"  MONTERREY "`. Normalízalo a `"monterrey"` encadenando dos métodos.
> 5. Imprime la primera y la última letra de tu nombre usando corchetes.

> [!nota] Esta lección en Swift
>
> [Métodos de cadenas](/cursos/swift/fundamentos/metodos-de-cadenas.html): los mismos métodos, con los nombres de Swift.
