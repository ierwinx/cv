---
titulo: "Comentarios y estilo"
resumen: "Comentarios de una línea, de varias y de documentación (KDoc); cuándo comentar y cuándo no; y las costumbres de escritura que hacen que tu código se lea como el de cualquier profesional de Kotlin."
minutos: 8
orden: 7
---

Un programa se escribe una vez y se lee muchas. Esta lección va de escribir para quien lea, que casi siempre serás tú dentro de unas semanas.

## Tres tipos de comentario

```kotlin title="Comentarios.kt"
/**
 * Calcula cuánto cuestan dos cafés.
 * Es un ejemplo de comentario de documentación.
 */
fun main() {
    // Un comentario de una línea: desde // hasta el final de la línea.
    val cafes = 2 // También puede ir al final de una línea de código.

    /*
     Un comentario de varias líneas.
     Todo lo que hay entre la apertura y el cierre se ignora.
     */
    val precioCafe = 45

    println(precioCafe * cafes)
}
```

```salida
90
```

| Forma | Para qué |
| --- | --- |
| `// …` | Una nota corta. Es la que más usarás. |
| `/* … */` | Una nota larga, o para desactivar temporalmente un trozo de código. |
| `/** … */` | **Documentación** (se llama KDoc). Va justo antes de lo que documenta, e IntelliJ la muestra cuando pasas el ratón sobre ese nombre en cualquier parte del proyecto. La usarás sobre todo con tus funciones y clases. |

> [!consejo] Comentar y descomentar rápido
>
> Selecciona varias líneas en IntelliJ y pulsa <kbd>Ctrl</kbd> + <kbd>/</kbd> (<kbd>⌘</kbd> + <kbd>/</kbd> en Mac): les pone `//` delante a todas. Vuelve a pulsarlo para quitarlo. Es la forma más rápida de desactivar un trozo de código mientras pruebas algo.

## Qué comentar y qué no

Un buen comentario explica **por qué**, no **qué**. El qué ya lo dice el código:

```kotlin
// Mal: repite lo que ya se lee.
// Suma 1 a intentos.
intentos += 1

// Bien: explica algo que el código no dice.
// El primer intento no cuenta: es de prueba.
intentos += 1
```

Y antes de escribir un comentario, pregúntate si un nombre mejor lo haría innecesario. `val t = 86400 // segundos en un día` es peor que `val segundosEnUnDia = 86_400`, que no necesita comentario.

## El estilo de Kotlin

Estas costumbres no las exige el compilador, pero las sigue toda la comunidad (y las guías oficiales de Kotlin y de Android), y el código que las respeta se lee mucho mejor:

- **Nombres en *camelCase*** para valores, variables y funciones: `precioFinal`. Los **tipos** empiezan con mayúscula: `String`, `Int`, y los que crearás tú más adelante. Los **archivos** también: `Variables.kt`.
- **Sangría de 4 espacios** dentro de cada bloque. IntelliJ la pone sola.
- **Un espacio a cada lado de los operadores**: `a + b`, no `a+b`. Y después de las comas.
- **Una instrucción por línea.** Kotlin deja separar varias con `;`, pero nadie lo hace.
- **Líneas en blanco para separar ideas**, como los párrafos de un texto.
- **Nombres claros antes que cortos.** `val n = 5` solo vale para algo que dura dos líneas; para todo lo demás, un nombre que diga qué es.

> [!consejo] Que IntelliJ formatee por ti
>
> Pulsa <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>L</kbd> (<kbd>⌥</kbd> + <kbd>⌘</kbd> + <kbd>L</kbd> en Mac), o **Code → Reformat Code**. IntelliJ recoloca sangría, espacios y saltos de línea según el estilo oficial de Kotlin. Úsalo a menudo.

## Comparar dos versiones

Las dos hacen exactamente lo mismo:

```kotlin
fun main() {
val a=250;val b=3
val c=a*b;println(c) }
```

```kotlin
fun main() {
    val precioUnitario = 250
    val cantidad = 3

    val total = precioUnitario * cantidad
    println(total)
}
```

Al compilador le da igual. A ti, no.

> [!resumen] En resumen
>
> `//` comenta una línea, `/* */` varias y `/** */` documenta (KDoc). Comenta el porqué, no el qué, y prefiere un buen nombre a un comentario. Sigue el estilo de Kotlin: *camelCase*, sangría de 4 espacios, espacios alrededor de los operadores y una instrucción por línea. Reformatea con <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>L</kbd>.

> [!ejercicio] Practica
>
> 1. Toma uno de tus archivos de lecciones anteriores y añade un comentario KDoc `/** */` encima de su `fun main()` explicando qué hace el programa.
> 2. Escribe `val x=1200;val y=12;val z=x/y;println("pago: "+z)` dentro de un `main` y pulsa el atajo de reformatear. ¿Qué cambió? Termina de arreglarlo a mano con buenos nombres.
> 3. Desactiva tres líneas de un programa con <kbd>Ctrl</kbd> + <kbd>/</kbd>, ejecútalo, y vuelve a activarlas.
> 4. Busca en tu código un comentario que diga *qué* hace una línea y sustitúyelo por un nombre mejor.

> [!nota] Esta lección en Swift
>
> [Comentarios y estilo](/cursos/swift/fundamentos/comentarios-y-estilo.html): los mismos comentarios, la documentación con `///` y el reindentado de Xcode.
