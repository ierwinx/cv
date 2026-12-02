---
titulo: "Tu primer tipo: class"
resumen: "Crear un tipo nuevo con `class` y sus propiedades en el constructor, crear instancias, leer y cambiar sus propiedades, la diferencia entre `val` y `var` en una propiedad, y guardar muchas en una lista."
minutos: 12
orden: 1
---

En el proyecto de la lista de tareas, una tarea vivía repartida en dos listas: el texto en una y si estaba hecha en otra. Funcionaba, pero bastaba un descuido para que se descuadraran. Lo natural es que una tarea sea **una sola cosa** que lleva dentro su texto y su estado. En Kotlin, esa "cosa" se crea con **`class`** (clase).

## Declarar un tipo

```kotlin title="Tarea.kt"
class Tarea(var texto: String, var hecha: Boolean)

fun main() {
    val compra = Tarea("Comprar leche", false)

    println(compra.texto)
    println(compra.hecha)
}
```

```salida
Comprar leche
false
```

Vamos por partes:

- `class Tarea(…)` crea un **tipo nuevo** llamado `Tarea`. A partir de aquí, `Tarea` es un tipo como `Int` o `String`.
- Entre los paréntesis, `var texto: String` y `var hecha: Boolean` son sus **propiedades**: los datos que lleva cada tarea. Al escribirlas ahí, en la misma línea que el nombre, forman también el **constructor**: lo que hace falta para crear una tarea.
- `Tarea("Comprar leche", false)` crea una tarea concreta. Se llama al tipo como si fuera una función (sin `new`, a diferencia de Java). A cada valor creado a partir de un tipo se le llama **instancia** (u **objeto**).
- Con un punto lees cada propiedad: `compra.texto`. Ya lo hacías con `lista.size` o `texto.length`; ahora las propiedades son tuyas.

> [!nota] El plano y la casa
>
> Piensa en la clase como en el **plano** de una casa y en cada instancia como en una **casa** construida con ese plano. Un plano, muchas casas, cada una con sus propios muebles. Con `Tarea` puedes crear mil tareas, cada una con su texto.

Los nombres de los tipos se escriben en **`UpperCamelCase`**, empezando con mayúscula: `Tarea`, `CuentaBancaria`, `Producto`. Así se distinguen de un vistazo de las variables y funciones, que empiezan con minúscula.

Como en cualquier función, al crear la instancia puedes usar los nombres: `Tarea(texto = "Comprar leche", hecha = false)`. Con tipos de muchos parámetros, se agradece.

## Cambiar propiedades

```kotlin title="Cambiar.kt"
class Tarea(var texto: String, var hecha: Boolean)

fun main() {
    val compra = Tarea("Comprar leche", false)
    compra.hecha = true
    compra.texto = "Comprar leche de almendra"

    println("${compra.texto}: ${compra.hecha}")
}
```

```salida
Comprar leche de almendra: true
```

¿Cómo puede cambiar `compra` si es un `val`? Igual que con `val compra = mutableListOf(…)`: `val` significa que `compra` siempre será **la misma tarea** (no puedes hacer `compra = otraTarea`), pero las propiedades `var` de esa tarea sí pueden cambiar. Lo que decide si una propiedad se puede cambiar es **cómo la declaras en la clase**:

```kotlin title="Propiedad.kt" falla
class Tarea(val texto: String, var hecha: Boolean)

fun main() {
    val compra = Tarea("Comprar leche", false)
    compra.hecha = true
    compra.texto = "Otra cosa"
}
```

```salida
Propiedad.kt:6:12: error: 'val' cannot be reassigned.
```

`hecha` es `var` y cambia sin problema; `texto` es `val` y queda fijo desde que se crea la tarea. Igual que con las variables, **empieza con `val`** y usa `var` solo en las propiedades que de verdad tengan que cambiar.

> [!aviso] Diferencia con Swift
>
> En Swift, una instancia de `struct` guardada con `let` no deja cambiar **nada**, ni siquiera sus propiedades `var`. En Kotlin lo que manda es la propiedad. Esta diferencia tiene un porqué (los *tipos de valor* y *de referencia*) que verás a fondo en unas lecciones.

## ¿Y si la imprimo?

```kotlin title="Imprimir.kt"
class Tarea(val texto: String, var hecha: Boolean)

fun main() {
    println(Tarea("Comprar leche", false))
}
```

La salida será algo parecido a esto, y el número cambia en cada ejecución:

```texto
Tarea@5ca881b5
```

Una clase normal no sabe cómo mostrarse, así que Kotlin imprime su nombre y un código interno. En la lección de `data class` verás cómo conseguir `Tarea(texto=Comprar leche, hecha=false)` con una sola palabra. Mientras tanto, imprime las propiedades que te interesen.

## Muchas instancias en una lista

Un tipo tuyo se usa en todas partes donde se usa un tipo de Kotlin. Por ejemplo, en una lista:

```kotlin title="Lista.kt"
class Tarea(val texto: String, var hecha: Boolean)

fun main() {
    val tareas = mutableListOf(
        Tarea("Comprar leche", false),
        Tarea("Estudiar Kotlin", true),
        Tarea("Llamar a mamá", false),
    )

    tareas.add(Tarea("Regar las plantas", false))
    tareas[0].hecha = true

    for (tarea in tareas) {
        println("${if (tarea.hecha) "✅" else "⬜"} ${tarea.texto}")
    }

    val pendientes = tareas.filter { !it.hecha }
    println("Pendientes: ${pendientes.size}")
}
```

```salida
✅ Comprar leche
✅ Estudiar Kotlin
⬜ Llamar a mamá
⬜ Regar las plantas
Pendientes: 2
```

Mira lo que cambió respecto al proyecto: una sola lista, `MutableList<Tarea>`. Añadir una tarea es **un** `add`, y es imposible que su texto y su estado se separen. `tareas[0].hecha = true` cambia la propiedad de la tarea que está en la posición 0. Y `filter`, `map` y compañía funcionan igual, ahora con `it.hecha` o `it.texto`.

(La coma después del último elemento es opcional; ponerla hace más cómodo añadir líneas.)

> [!resumen] En resumen
>
> `class Nombre(val propiedad: Tipo, var otra: Tipo)` crea un tipo nuevo con sus propiedades y su constructor en una línea. Cada valor de ese tipo es una instancia, que se crea con `Nombre(valor, …)`. Las propiedades se leen y cambian con un punto; las `val` no se pueden cambiar y las `var` sí, aunque la instancia esté guardada en un `val`. Los tipos se nombran en `UpperCamelCase` y se usan como cualquier otro.

> [!ejercicio] Practica
>
> 1. Crea una `class Libro` con `titulo`, `autor` y `paginas`. Crea tres libros en una lista e imprime el título del más largo (pista: `maxByOrNull { it.paginas }`).
> 2. Crea una `class Contacto` con `nombre` (`val`) y `telefono` (`var`). Cambia el teléfono e intenta cambiar el nombre.
> 3. Escribe una función `fun describir(libro: Libro): String` que devuelva "Título, de Autor (N páginas)".
> 4. Con la lista de tareas de la lección, obtén con `map` una lista con solo los textos de las tareas hechas.

> [!nota] Esta lección en Swift
>
> [Tu primer tipo: struct](/cursos/swift/objetos/tu-primer-tipo.html): las estructuras de Swift y su inicializador automático.
