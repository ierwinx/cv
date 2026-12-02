---
titulo: "Entender los errores"
resumen: "Errores de compilación, advertencias y excepciones en ejecución: cómo leer cada uno, dónde mirar en una traza y qué hacer cuando el mensaje no tiene sentido."
minutos: 12
orden: 7
---

Vas a ver errores todos los días, también cuando lleves años programando. No son un fracaso: son **la forma en que Kotlin te habla**. Esta lección te enseña a escucharlo.

## Dos momentos en los que algo puede fallar

| Momento | Quién lo detecta | Qué pasa |
| --- | --- | --- |
| **Al compilar** | El compilador | El programa no llega a ejecutarse. Ni una línea. |
| **Al ejecutar** | El propio programa, mientras corre | El programa lanza una **excepción** y se detiene en la línea que falló. |

Kotlin es estricto al compilar precisamente para que la segunda fila ocurra lo menos posible. Un error de compilación es una buena noticia disfrazada: es un fallo que **nunca** verá ninguna persona que use tu app.

## Anatomía de un error de compilación

En tu proyecto `Saludos`, cambia `Main.kt` por esto, que tiene un fallo a propósito:

```kotlin title="Main.kt"
fun main() {
    val edad = 30
    edad = 31
    println(edad)
}
```

Antes de ejecutar nada, IntelliJ ya subraya `edad = 31` en rojo. Si pasas el ratón por encima, o si ejecutas, verás el mensaje:

```salida
e: file:///…/Saludos/src/main/kotlin/Main.kt:3:5 'val' cannot be reassigned.
```

Léelo por partes:

1. **`e:`**: es un error (*error*), así que no compila. Una advertencia empezaría por `w:` (*warning*).
2. **La ruta y `:3:5`**: archivo `Main.kt`, línea 3, carácter 5. En IntelliJ puedes **hacer clic** en la ruta y te lleva directamente allí.
3. **El mensaje**: "una `val` no se puede reasignar". En una palabra: *no puedes cambiar `edad`*.

Todavía no sabes qué son `val` y `var` (es la primera lección del próximo módulo), pero fíjate en que **el propio error te ha enseñado algo del lenguaje**: los datos guardados con `val` no se pueden cambiar. Los errores de Kotlin son, a menudo, pequeñas lecciones.

> [!consejo] El arreglo rápido de IntelliJ
>
> Pon el cursor sobre lo subrayado y pulsa <kbd>Alt</kbd> + <kbd>Intro</kbd> (<kbd>⌥</kbd> + <kbd>Intro</kbd> en Mac). IntelliJ te propone soluciones; aquí, por ejemplo, cambiar `val` por `var`. Úsalo con cabeza: lee qué te propone antes de aceptarlo.

> [!nota] Desde la terminal se ve un poco distinto
>
> Si compilas con `kotlinc`, el mismo error sale así, con un dibujo que señala el sitio exacto:
>
> ```salida
> Main.kt:3:5: error: 'val' cannot be reassigned.
>     edad = 31
>     ^^^^
> ```
>
> JetBrains pule los mensajes del compilador de vez en cuando, así que con otra versión el tuyo puede no ser idéntico letra por letra. Lo que no cambia es la estructura: tipo, archivo, línea, columna y explicación.

## Los errores que más verás al principio

| Mensaje | Qué significa | Qué hacer |
| --- | --- | --- |
| `unresolved reference 'Println'` | Ese nombre no existe. | Revisa mayúsculas y erratas: `println`, no `Println`. |
| `syntax error: Expecting '"'` | Un texto se abrió con `"` y nunca se cerró. | Añade la comilla de cierre. |
| `'val' cannot be reassigned` | Intentas cambiar algo que es constante. | Lo verás en la primera lección del módulo 1. |
| `initializer type mismatch: expected 'Int', actual 'String'` | Mezclas un texto con un número donde no se puede. | Revisa las comillas: `"30"` es texto, `30` es número. |
| `syntax error: Expecting ')'` | Falta un paréntesis de cierre. | Busca el paréntesis que abriste y no cerraste. |
| `syntax error: Expecting '}'` | Falta una llave de cierre. | El error sale al final del archivo; la llave que falta puede ser de mucho más arriba. |

## Cuando el mensaje no tiene sentido

A veces el compilador acierta en **dónde** está el problema pero se equivoca en **qué** es, o te da varios errores por un único fallo. Olvidar una llave de cierre al final de `main` es el ejemplo clásico: el error aparece en la **última línea del archivo**, aunque la llave que falta pertenezca a una línea de mucho más arriba. El compilador llega al final esperando todavía el `}` y es ahí donde se da cuenta.

> [!consejo] La regla de oro
>
> Si el mensaje no tiene sentido, **mira la posición** y revisa esa línea y las anteriores buscando lo de siempre: una comilla, un paréntesis o una llave sin cerrar, o un nombre mal escrito. IntelliJ te ayuda: si pones el cursor junto a una llave o un paréntesis, resalta su pareja.

> [!aviso] Arregla el primer error, no el último
>
> Un solo fallo puede provocar varios errores en cadena, porque el compilador se desorienta y ya no entiende lo que viene después. Arregla siempre **el primero** de la lista y vuelve a compilar: muchas veces los demás desaparecen solos.

## Advertencias: compila, pero algo huele raro

Escribe esto:

```kotlin title="Main.kt"
fun main() {
    println("Hola, mundo")
    2 + 2
}
```

IntelliJ pinta `2 + 2` de otro color y, al pasar el ratón, te dice que **la expresión no se usa**: calculas `2 + 2` y no haces nada con el resultado, lo cual seguramente es un descuido. Aun así, el programa **sí se ejecuta**.

Hay dos fuentes de advertencias, y conviene distinguirlas:

| Quién avisa | Dónde lo ves | Ejemplos |
| --- | --- | --- |
| **IntelliJ** (sus *inspecciones*) | Subrayado o color en el editor, y el contador amarillo de arriba a la derecha. | Una expresión o una variable que no se usa, código que se puede simplificar. |
| **El compilador** | En la salida al compilar, en líneas que empiezan por `w:` (o `warning:` con `kotlinc`). | Usos sospechosos que el propio lenguaje detecta. Irán apareciendo a lo largo del curso. |

El aviso de `2 + 2` lo da IntelliJ; el compilador lo deja pasar en silencio. Por eso conviene escribir siempre en el editor y no solo compilar desde la terminal.

> [!aviso] No ignores las advertencias
>
> Una advertencia casi siempre es un error que todavía no ha dado la cara. Acostúmbrate desde ya a dejar tus programas **sin ninguna**: cuando un proyecto acumula cuarenta, nadie ve la número cuarenta y uno, que es la que importaba. El icono amarillo de arriba a la derecha del editor te dice cuántas hay en el archivo.

## Errores en ejecución: las excepciones

Hay fallos que el compilador no puede prever, porque dependen de lo que pase mientras el programa corre. Este pide el elemento número 5 de una lista que solo tiene 3 (las listas las verás en el módulo 1):

```kotlin title="Main.kt"
fun main() {
    val numeros = listOf(10, 20, 30)
    println("Antes")
    println(numeros[5])
    println("Después")
}
```

```salida
Antes
Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 5 out of bounds for length 3
	at java.base/java.util.Arrays$ArrayList.get(Arrays.java:…)
	at MainKt.main(Main.kt:4)
	at MainKt.main(Main.kt)
```

Compiló sin problema, empezó a ejecutarse (sale `Antes`) y **se detuvo en seco** en la línea 4: `Después` nunca se imprime. Lo que ves es una **excepción** con su **traza** (en inglés, *stack trace*). Se lee así:

1. **La primera línea** dice qué pasó: `ArrayIndexOutOfBoundsException` ("posición fuera de los límites") y el detalle: pediste la posición 5 de algo que mide 3.
2. **Las líneas con `at`** dicen por dónde pasaba el programa, de lo más interno a lo más externo. Las que mencionan `java.base` o `kotlin.` son de las tripas del sistema. **Busca la primera que mencione tu archivo**: `Main.kt:4`. Ese es tu sitio.

En IntelliJ, `Main.kt:4` aparece como enlace: haz clic y vas directo a la línea.

> [!nota] Kotlin prefiere detenerse a seguir con datos incorrectos
>
> Una excepción parece brusca, pero es mucho mejor una app que se detiene y te enseña dónde que una app que sigue adelante con datos incorrectos sin que nadie se entere. Más adelante aprenderás a **capturar** excepciones para reaccionar a ellas en lugar de dejar que paren el programa.

## Cuando no sabes qué hacer

1. **Lee el mensaje entero**, despacio, y ve a la línea y la columna que indica.
2. **Revisa esa línea y la anterior**: comillas, paréntesis, llaves, mayúsculas.
3. **Busca el mensaje en internet**, copiando la parte fija (sin tus nombres de variables). Alguien lo tuvo antes que tú.
4. **Deshaz el último cambio.** Si funcionaba hace cinco minutos, el error está en lo que tocaste desde entonces.

> [!resumen] En resumen
>
> Un error de compilación (`e:`) impide que el programa se ejecute; una advertencia (`w:`) no, pero merece tu atención; una excepción en ejecución detiene el programa en la línea que falla. En una traza, busca la primera línea `at` que mencione tu archivo. Si el mensaje no tiene sentido, fíate de la posición. Arregla siempre el primer error.

> [!ejercicio] Rompe a propósito
>
> Partiendo de un `println("Hola")` dentro de `main` que funciona, provoca uno a uno estos errores. Antes de ejecutar, **predice** qué dirá el mensaje; luego compara:
>
> 1. Quita la comilla final.
> 2. Escribe `printl` en vez de `println`.
> 3. Quita el paréntesis final.
> 4. Quita la llave `}` del final del archivo y fíjate en qué línea marca el error.
> 5. Añade una línea suelta con `10 * 2` y comprueba en IntelliJ que es una advertencia, no un error: el programa se ejecuta igual.

> [!nota] Esta lección en Swift
>
> [Entender los errores](/cursos/swift/primeros-pasos/entender-los-errores.html): los mismos fallos, con los mensajes del compilador de Swift.
