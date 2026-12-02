---
titulo: "Constantes y variables"
resumen: "Guardar datos con nombre usando `val` y `var`, por qué Kotlin prefiere los valores que no cambian y cómo elegir buenos nombres."
minutos: 10
orden: 1
---

Un programa trabaja con datos: el nombre de una persona, el precio de un producto, la puntuación de una partida. Para usarlos, primero hay que **guardarlos con un nombre**. En Kotlin hay dos formas de hacerlo.

## `val`: un dato que no cambia

```kotlin title="Datos.kt"
fun main() {
    val nombre = "Ana"
    val anioDeNacimiento = 1995

    println(nombre)
    println(anioDeNacimiento)
}
```

```salida
Ana
1995
```

`val nombre = "Ana"` guarda el texto `"Ana"` con el nombre `nombre`. A partir de esa línea, cada vez que escribas `nombre`, Kotlin usará el valor guardado. `val` viene de *value*, valor: una vez guardado, **no se puede cambiar**. En otros lenguajes a esto se le llama **constante**, y en este curso usaremos las dos palabras.

## `var`: un dato que sí cambia

Si el dato tiene que cambiar mientras el programa corre, usa `var`:

```kotlin title="Puntos.kt"
fun main() {
    var puntos = 0
    println(puntos)

    puntos = 10
    println(puntos)

    puntos = puntos + 5
    println(puntos)
}
```

```salida
0
10
15
```

A un dato guardado con `var` se le llama **variable**. Fíjate en dos cosas:

- `var` solo se escribe **la primera vez**, al crearla. Para cambiarla después basta con el nombre y un `=`.
- `puntos = puntos + 5` no es una ecuación matemática: significa "calcula `puntos + 5` con el valor que tiene ahora (`10`) y guarda el resultado en `puntos`".

## Si intentas cambiar un `val`

```kotlin title="Error.kt" falla
fun main() {
    val edad = 30
    edad = 31
}
```

```salida
Error.kt:3:5: error: 'val' cannot be reassigned.
```

Es el error que viste en la lección de errores, y ahora sabes exactamente qué significa. IntelliJ lo marca en rojo antes de compilar, y con <kbd>Alt</kbd> + <kbd>Intro</kbd> te ofrece cambiar `val` por `var`.

## ¿Cuándo usar cada una?

La regla de Kotlin es sencilla: **usa `val` siempre, y cambia a `var` solo si de verdad el valor tiene que cambiar.**

Parece una manía, pero tiene una razón poderosa: cuando lees `val`, sabes que ese valor será el mismo en todo el programa, y no tienes que buscar en cien líneas si alguien lo modificó. Menos cosas que cambian significa menos sitios donde puede esconderse un error.

> [!consejo] IntelliJ te avisa
>
> Si declaras algo con `var` y nunca lo cambias, IntelliJ lo subraya y te sugiere convertirlo en `val`. Hazle caso.

## Cómo nombrar tus datos

Las reglas obligatorias:

- Un nombre puede tener letras, números y guiones bajos, pero **no puede empezar por un número**: `jugador1` sí, `1jugador` no.
- **No puede tener espacios**: `nombre completo` no es un nombre válido.
- **Mayúsculas y minúsculas cuentan**: `edad` y `Edad` son dos cosas distintas.
- No puedes usar las palabras reservadas del lenguaje, como `val`, `var` o `if`.

Y la costumbre que sigue todo el mundo en Kotlin, llamada *camelCase*: todo en minúsculas, y si el nombre tiene varias palabras, cada palabra nueva empieza con mayúscula, sin espacios ni guiones: `nombreCompleto`, `precioConDescuento`, `anioDeNacimiento`.

> [!aviso] Evita acentos y eñes en los nombres
>
> Kotlin los admite (`val año = 2026` compila), pero mezclan mal con el teclado de otras personas y con muchas herramientas. Escribe `anio` o `year`. Dentro de los textos entre comillas sí puedes poner todos los acentos que quieras.

**Elige nombres que expliquen qué guardan.** `val p = 120` no le dice nada a nadie; `val precioEnPesos = 120` se explica solo. Dentro de un mes, la persona que lea tu código serás tú.

## Varias a la vez

Puedes usar un valor para calcular otro:

```kotlin title="Edad.kt"
fun main() {
    val anioActual = 2026
    val anioDeNacimiento = 1995
    val edad = anioActual - anioDeNacimiento

    println("Edad: " + edad)
}
```

```salida
Edad: 31
```

> [!resumen] En resumen
>
> `val` guarda un valor que no puede cambiar; `var` guarda una variable, que sí. Usa `val` por defecto y `var` solo cuando el valor deba cambiar. Los nombres van en *camelCase*, no empiezan por número, no tienen espacios y deben explicar qué guardan.

> [!ejercicio] Practica
>
> 1. Crea `Variables.kt` con valores para tu nombre, tu ciudad y tu año de nacimiento, e imprímelos.
> 2. Calcula tu edad en un `val` a partir del año actual y el de nacimiento.
> 3. Crea una variable `vidas` que empiece en 3. Réstale 1 dos veces, imprimiendo su valor después de cada cambio.
> 4. Cambia `vidas` de `var` a `val` y lee el error. Vuelve a dejarla como estaba.
> 5. ¿Cuáles de estos nombres son válidos? `precioFinal`, `2jugadores`, `nombre_usuario`, `mi edad`, `var`. Compruébalo en el código.

> [!nota] Esta lección en Swift
>
> [Constantes y variables](/cursos/swift/fundamentos/constantes-y-variables.html): lo mismo con `let` y `var`.
