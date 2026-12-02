---
titulo: "Objetos y referencias"
resumen: "Qué pasa al asignar un objeto a otra variable: en Kotlin no se copia, se comparte. Qué es una referencia, la diferencia entre `==` y `===`, los errores típicos y cómo evitarlos con propiedades `val`."
minutos: 13
orden: 5
---

Hay una pregunta que todavía no te has hecho: si tienes un objeto en una variable y escribes `val otra = objeto`, ¿tienes **dos** objetos o **uno** con dos nombres? La respuesta cambia por completo cómo se comporta tu programa, y entenderla te ahorrará muchos errores difíciles de encontrar.

## Los objetos se comparten

```kotlin title="Referencia.kt"
class Cuenta(val titular: String, var saldo: Int)

fun main() {
    val deAna = Cuenta("Ana", 500)
    val compartida = deAna

    compartida.saldo -= 200

    println(deAna.saldo)
    println(compartida.saldo)
    println(deAna === compartida)
}
```

```salida
300
300
true
```

`val compartida = deAna` **no** crea otra cuenta: crea otro nombre para **la misma** cuenta. Las dos variables apuntan al mismo objeto, así que un cambio por un lado se ve por el otro. Lo que guarda una variable de tipo `Cuenta` no es la cuenta en sí, sino una **referencia**: una especie de dirección que señala dónde vive el objeto en la memoria.

Piénsalo así: es como **compartir el enlace** a un documento en la nube. No le das a nadie una copia; le das el enlace, y todos editan el mismo documento.

En Kotlin, **todas las clases funcionan así**, también `MutableList` o `MutableMap`. Ya lo intuías: por eso podías hacer `add` en una lista guardada en un `val`.

## `==` y `===`

`===` pregunta "¿son **el mismo** objeto?". `==` pregunta "¿son **iguales**?". Con una clase normal, Kotlin no sabe qué significa que dos cuentas sean iguales, así que `==` también compara si son el mismo objeto:

```kotlin title="Comparar.kt"
class Cuenta(val titular: String, var saldo: Int)

fun main() {
    val a = Cuenta("Ana", 500)
    val b = Cuenta("Ana", 500)
    val c = a

    println(a == b)
    println(a == c)
    println(a === c)
}
```

```salida
false
true
true
```

`a` y `b` tienen exactamente los mismos datos, pero son **dos objetos distintos**, y para una clase normal eso basta para que `==` diga `false`. En la próxima lección verás cómo hacer que `==` compare los datos, con `data class`.

## ¿Y los números y textos?

Si las variables guardan referencias, ¿por qué `var b = a` con dos `Int` nunca te dio sorpresas? Porque `Int`, `Double`, `Boolean` o `String` **no se pueden cambiar por dentro**: no tienen ninguna propiedad `var` ni métodos que los modifiquen. `b += 1` no cambia el número que comparten; hace que `b` apunte a **otro** número. Si un objeto no puede cambiar, da igual que esté compartido: nadie puede llevarse una sorpresa.

Esa es la gran pista para tus propios tipos.

## El error típico: cambios que aparecen solos

```kotlin title="Sorpresa.kt"
class Tarea(val texto: String, var hecha: Boolean = false)

fun main() {
    val tareas = listOf(Tarea("Comprar leche"), Tarea("Estudiar Kotlin"))

    val primera = tareas[0]
    primera.hecha = true

    println(tareas[0].hecha)
}
```

```salida
true
```

`tareas` es una `List` (no mutable) y aun así su primera tarea cambió. La lista no cambió: sigue teniendo las mismas dos tareas. Pero la **tarea** era la misma que `primera`, y esa sí cambió. En un programa pequeño se ve venir; en uno grande, el cambio aparece "por arte de magia" lejos de donde se hizo, y es de los errores más difíciles de encontrar.

## Cómo evitarlo: objetos que no cambian

La defensa más eficaz es la misma que te protege a ti con los números: que tus objetos **no se puedan cambiar por dentro**. Declara las propiedades con `val`, y cuando quieras "cambiar" algo, crea un objeto **nuevo** con el dato distinto:

```kotlin title="Inmutable.kt"
class Tarea(val texto: String, val hecha: Boolean = false) {
    fun completada(): Tarea = Tarea(texto, true)
}

fun main() {
    val original = Tarea("Comprar leche")
    val terminada = original.completada()

    println(original.hecha)
    println(terminada.hecha)
}
```

```salida
false
true
```

`completada()` no toca la tarea original: devuelve una nueva. Fíjate en el nombre en participio, como `sorted()` frente a `sort()`. Así, quien tenga una referencia a `original` puede estar tranquilo: nadie se la va a cambiar.

Escribir a mano esas copias es pesado cuando hay muchas propiedades. En la próxima lección, `data class` te dará una función `copy` hecha.

> [!nota] Diferencia con Swift
>
> Swift tiene dos clases de tipos: los `struct`, que **se copian** al asignarlos (cada variable tiene su propia tarea), y las `class`, que se comparten como en Kotlin. En Swift se recomienda empezar siempre con `struct`. En Kotlin todas las clases se comparten, y la forma de conseguir esa misma tranquilidad es usar propiedades `val` y crear objetos nuevos en lugar de modificar los existentes. Es exactamente como se trabaja con el estado en Jetpack Compose.

## ¿Cuándo sí quiero compartir?

Compartir no es malo: a veces es justo lo que necesitas. Una cuenta bancaria es **una**: si la ven dos pantallas de la app, las dos deben mostrar el mismo saldo. La regla práctica:

| Si el tipo representa… | Hazlo… |
| --- | --- |
| **Datos**: una tarea, un producto, una coordenada, una configuración. | Con propiedades `val` (y `data class`, en la próxima lección). Para cambiar, crea uno nuevo. |
| **Algo con identidad propia** que varias partes deben ver igual: una cuenta, una partida en curso, una conexión. | Con propiedades `var` y métodos que las cambian, sabiendo que se comparte. |

> [!resumen] En resumen
>
> Una variable de tipo clase guarda una **referencia** al objeto: asignarla a otra variable no copia el objeto, lo comparte, y un cambio se ve desde todas. `===` comprueba si son el mismo objeto; `==` en una clase normal hace lo mismo. Los tipos que no se pueden cambiar por dentro (como `Int` o `String`) se comparten sin peligro. Para tus datos, usa propiedades `val` y crea objetos nuevos en lugar de modificar los existentes.

> [!ejercicio] Practica
>
> 1. Crea una `class Marcador(var puntos: Int)` y dos variables que apunten al mismo marcador ("el del equipo" y "el del estadio"). Suma puntos por una y lee por la otra.
> 2. Escribe una función `fun reiniciar(marcador: Marcador)` que ponga los puntos a 0. ¿Cambia el marcador original? ¿Por qué?
> 3. Añade a la `Tarea` inmutable un método `renombrada(texto: String): Tarea`.
> 4. Para cada uno de estos, decide si lo harías con propiedades `val` o `var` y justifícalo: un color, una partida de ajedrez en línea, un punto en un mapa, la conexión a una impresora.

> [!nota] Esta lección en Swift
>
> [struct y class: valor y referencia](/cursos/swift/objetos/valor-y-referencia.html): en Swift, los structs se copian y las clases se comparten.
