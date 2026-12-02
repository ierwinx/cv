---
titulo: "Constructores"
resumen: "Parámetros del constructor que no son propiedades, preparar y validar datos al crear un objeto con bloques `init`, constructores secundarios y funciones que devuelven `null` si los datos no sirven."
minutos: 12
orden: 4
---

El constructor que escribes en la cabecera de la clase es cómodo, pero guarda los valores tal cual. ¿Y si quieres limpiar el texto de una tarea antes de guardarlo? ¿O impedir que se cree una tarea vacía? Para eso puedes añadir código que se ejecuta al crear cada objeto.

## Parámetros que no son propiedades

Hasta ahora, cada parámetro del constructor llevaba `val` o `var`, y eso lo convertía en propiedad. Si **quitas** el `val`, el parámetro solo existe mientras se crea el objeto, y puedes usarlo para calcular las propiedades:

```kotlin title="Preparar.kt"
class Tarea(texto: String) {
    val texto = texto.uppercase()
    var hecha = false
}

fun main() {
    val compra = Tarea("Comprar leche")
    println(compra.texto)
}
```

```salida
COMPRAR LECHE
```

- `class Tarea(texto: String)`: `texto` es un **parámetro** del constructor, no una propiedad.
- `val texto = texto.uppercase()`: la **propiedad** `texto` se calcula a partir del parámetro. Es el único sitio donde a la derecha del `=` puedes usar el parámetro.

Cualquier propiedad tiene que tener valor al terminar de crear el objeto. Kotlin lo comprueba: si declaras una propiedad sin valor y sin forma de calcularlo, no compila.

## Bloques `init`

Si necesitas **ejecutar código** al crear el objeto, no solo calcular una propiedad, escríbelo en un bloque `init`. Es el sitio perfecto para validar:

```kotlin title="Init.kt"
class Producto(val nombre: String, val precio: Int) {
    init {
        require(nombre.isNotEmpty()) { "El nombre no puede estar vacío." }
        require(precio > 0) { "El precio debe ser mayor que cero." }
    }
}

fun main() {
    try {
        val cafe = Producto("Café", 45)
        println("${cafe.nombre}: ${cafe.precio}")
        val raro = Producto("Té", -3)
        println(raro.nombre)
    } catch (e: IllegalArgumentException) {
        println("No se pudo crear: ${e.message}")
    }
}
```

```salida
Café: 45
No se pudo crear: El precio debe ser mayor que cero.
```

El bloque `init` se ejecuta **cada vez** que se crea un `Producto`, justo después de guardar las propiedades. Si un `require` falla, la excepción sale del constructor y el objeto **nunca llega a existir**. Así es imposible que haya un `Producto` con precio negativo en tu programa: es la mejor manera de proteger las reglas de un tipo.

## Constructores secundarios

A veces quieres ofrecer **otra forma** de crear el objeto. Por ejemplo, crear una temperatura a partir de grados Fahrenheit. Se añade un `constructor` dentro de la clase, que tiene que acabar llamando al principal con `: this(…)`:

```kotlin title="Secundario.kt"
class Temperatura(val celsius: Double) {
    constructor(fahrenheit: Int) : this((fahrenheit - 32) * 5.0 / 9)
}

fun main() {
    val hoy = Temperatura(25.0)
    val horno = Temperatura(356)

    println(hoy.celsius)
    println(horno.celsius)
}
```

```salida
25.0
180.0
```

Kotlin elige cuál usar por el tipo del argumento: con un `Double`, el principal; con un `Int`, el secundario. En la práctica, los constructores secundarios se usan poco en Kotlin: los **valores por defecto** en el constructor principal cubren casi todos los casos.

## Crear o devolver `null`

En Kotlin, un constructor siempre crea el objeto o lanza una excepción; no puede devolver `null`. Si prefieres que los datos incorrectos den `null` (como `toIntOrNull()`), escribe una función que compruebe antes de crear:

```kotlin title="OrNull.kt"
class Tarea(val texto: String, var hecha: Boolean = false)

fun crearTareaOrNull(texto: String): Tarea? {
    val limpio = texto.trim()
    if (limpio.isEmpty()) return null
    return Tarea(limpio)
}

fun main() {
    val tarea = crearTareaOrNull("   Regar las plantas ")
    if (tarea != null) {
        println("Creada: «${tarea.texto}»")
    }

    if (crearTareaOrNull("    ") == null) {
        println("No se puede crear una tarea vacía.")
    }
}
```

```salida
Creada: «Regar las plantas»
No se puede crear una tarea vacía.
```

Esta función tiene un fallo: nada obliga a usarla, y cualquiera puede escribir `Tarea("    ")` directamente. En la lección de visibilidad verás cómo meterla dentro de la clase, para escribir `Tarea.crearOrNull(…)`, y cerrar el otro camino.

| Usa… | Cuando… |
| --- | --- |
| Solo el constructor principal | Cualquier combinación de valores tiene sentido. |
| Parámetros sin `val` + propiedades calculadas a partir de ellos | Quieres preparar o transformar los datos. |
| `init { require(…) }` | Algunos datos no sirven y hay que explicar por qué. |
| Una función `…OrNull` | Algunos datos no sirven y basta con saber que no se pudo. |

> [!resumen] En resumen
>
> Un parámetro del constructor sin `val`/`var` no es propiedad: sirve para calcular las propiedades. Los bloques `init { … }` se ejecutan al crear cada objeto y son el sitio para validar con `require`; si fallan, el objeto no llega a existir. `constructor(…) : this(…)` añade otra forma de crear el objeto. Para devolver `null` con datos incorrectos, usa una función que compruebe antes de crear.

> [!ejercicio] Practica
>
> 1. Crea una `class Temperatura(val celsius: Double)` con una propiedad calculada `fahrenheit`.
> 2. Crea una `class Correo(direccion: String)` que guarde la dirección en minúsculas y sin espacios, y que exija con `require` que contenga `"@"`.
> 3. Crea una `class Edad(val anios: Int)` con un `init` que rechace números negativos o mayores de 130, y una función `crearEdadOrNull(anios: Int): Edad?`.
> 4. Pide a la persona el nombre y el precio de un producto, créalo y muestra el mensaje de la excepción si los datos no sirven.

> [!nota] Esta lección en Swift
>
> [Inicializadores](/cursos/swift/objetos/inicializadores.html): `init`, `init?` e `init` que lanza errores.
