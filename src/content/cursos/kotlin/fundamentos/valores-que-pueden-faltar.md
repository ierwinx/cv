---
titulo: "Valores que pueden faltar: null"
resumen: "Qué es un tipo anulable (`Int?`, `String?`), qué significa `null`, por qué Kotlin no te deja usar un anulable como si nada y cómo dar un valor por defecto con `?:`."
minutos: 12
orden: 13
---

En la lección de conversiones apareció un problema: `"hola".toIntOrNull()` no puede dar ningún número, y devolvió `null`. Esta lección va de ese `null`: qué es, qué tipos pueden tenerlo y cómo te protege Kotlin de él. Es una de las ideas que hacen a Kotlin más seguro que Java, y la usarás todos los días.

## El problema: datos que a veces no existen

Piensa en estos datos:

- El segundo apellido de una persona. Hay quien no tiene.
- El número que alguien escribió en un formulario. Puede haber escrito letras.
- La foto de perfil de un usuario. Quizá no subió ninguna.

En todos, **"no hay valor" es una respuesta perfectamente válida**, y el programa tiene que estar preparado para ella. En Java, cualquier variable puede valer `null` en cualquier momento, y si la usas sin darte cuenta el programa se cae con un `NullPointerException`. Es tan problemático que el inventor de `null` lo llamó "el error de los mil millones de dólares".

Kotlin lo resuelve de otra forma: **solo los tipos marcados como anulables pueden valer `null`**, y el compilador no te deja olvidarlo.

## Los tipos anulables

Se escriben con un `?` detrás del tipo:

| Tipo | Puede contener |
| --- | --- |
| `Int` | Siempre un número. |
| `Int?` | Un número **o `null`**. |
| `String` | Siempre un texto (aunque sea `""`). |
| `String?` | Un texto **o `null`**. |

```kotlin title="Anulables.kt"
fun main() {
    var apodo: String? = null
    println(apodo)

    apodo = "Anita"
    println(apodo)
}
```

```salida
null
Anita
```

`apodo` empieza sin valor y luego recibe uno. Al imprimir un `null`, Kotlin escribe la palabra `null`. Fíjate en que hay que escribir el tipo, `String?`: con un `null` a secas, Kotlin no podría deducir qué clase de dato iría ahí.

> [!nota] `null` no es cero ni texto vacío
>
> `0` es un número. `""` es un texto que no tiene letras. `null` es **la ausencia de valor**. Un `Int?` que vale `0` contiene un número; uno que vale `null`, no contiene nada.

## Los tipos normales nunca son `null`

Un `String` sin `?` **siempre** tiene un texto. Kotlin no te deja ponerle `null`:

```kotlin title="NoAnulable.kt" falla
fun main() {
    var nombre: String = null
}
```

```salida
NoAnulable.kt:2:26: error: null cannot be a value of a non-null type 'String'.
```

Esta es la gran ventaja: cuando ves un `String`, un `Int` o un `Double`, **sabes** que tiene valor. Solo tienes que preocuparte de los que llevan `?`.

## Un anulable no se usa como si nada

```kotlin title="SinComprobar.kt" falla
fun main() {
    val numero = "42".toIntOrNull()
    val siguiente = numero + 1
}
```

```salida
SinComprobar.kt:3:28: error: operator call is prohibited on a nullable receiver of type 'Int?'. Use '?.'-qualified call instead.
```

`numero` es un `Int?`. No puedes sumarle 1, porque podría ser `null`, y "nada más uno" no tiene sentido. Kotlin te obliga a **comprobarlo** primero. Lo mismo pasa con propiedades y métodos:

```kotlin title="SinComprobar.kt" falla
fun main() {
    val apodo: String? = null
    println(apodo.length)
}
```

```salida
SinComprobar.kt:3:18: error: only safe (?.) or non-null asserted (!!.) calls are allowed on a nullable receiver of type 'String?'.
```

Los dos mensajes ya te adelantan las soluciones (`?.`), que verás en la lección siguiente.

## Valor por defecto: el operador Elvis `?:`

La forma más sencilla de manejar un anulable es decir qué usar si es `null`. Ya lo viste en la lección de conversiones:

```kotlin title="PorDefecto.kt"
fun main() {
    val escrito = "doce"
    val cantidad = escrito.toIntOrNull() ?: 1

    val apodo: String? = null
    val saludo = "Hola, ${apodo ?: "amigo"}"

    println(cantidad)
    println(saludo)
}
```

```salida
1
Hola, amigo
```

`a ?: b` se lee "`a`, y si es `null`, `b`". El resultado ya **no** es anulable: es un `Int` o un `String` normal, listo para usar. (Se llama operador **Elvis** porque, girado, `?:` recuerda al tupé de Elvis Presley.) Tiene sentido cuando existe un valor por defecto razonable. Cuando no lo hay (no tiene sentido inventarse una edad), necesitas las herramientas de la lección siguiente.

## El atajo peligroso: `!!`

Existe una forma de decirle a Kotlin "confía en mí, esto no es `null`": dos signos de admiración detrás del valor. Si tiene algo, te lo da; si es `null`, **el programa se detiene**:

```salida
Exception in thread "main" java.lang.NullPointerException
```

Justo el error que Kotlin quería evitar. **En este curso no usaremos `!!`**: siempre hay una forma segura, y la verás en la siguiente lección. Cuando la veas en código ajeno, tómala como una señal de alerta.

> [!resumen] En resumen
>
> Un tipo anulable (`Int?`, `String?`) puede tener un valor o ser `null`. Los tipos sin `?` nunca son `null`. Kotlin no te deja usar un anulable sin comprobarlo antes. `?:` da un valor por defecto si es `null`. `!!` fuerza el valor y detiene el programa si es `null`: evítalo.

> [!ejercicio] Practica
>
> 1. Declara `var segundoApellido: String? = null` e imprime si es `null`. Dale un valor y vuelve a comprobarlo.
> 2. Convierte `"7"`, `"siete"` y `"7.5"` a `Int` con `toIntOrNull() ?: 0` e imprime los tres resultados. ¿Por qué falla `"7.5"`?
> 3. Pasa el ratón en IntelliJ sobre `val x = "3.14".toDoubleOrNull()`. ¿Qué tipo tiene?
> 4. Intenta sumar 1 directamente a `"10".toIntOrNull()` y lee el error. Arréglalo con `?:`.

> [!nota] Esta lección en Swift
>
> [Valores que pueden faltar: opcionales](/cursos/swift/fundamentos/valores-que-pueden-faltar.html): los opcionales `Int?` y `String?`, y el operador `??`.
