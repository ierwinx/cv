---
titulo: "Constantes y variables"
resumen: "Guardar datos con nombre usando `let` y `var`, por qué Swift prefiere las constantes y cómo elegir buenos nombres."
minutos: 10
orden: 1
---

Un programa trabaja con datos: el nombre de una persona, el precio de un producto, la puntuación de una partida. Para usarlos, primero hay que **guardarlos con un nombre**. En Swift hay dos formas de hacerlo.

## `let`: un dato que no cambia

```swift title="datos.swift"
let nombre = "Ana"
let anioDeNacimiento = 1995

print(nombre)
print(anioDeNacimiento)
```

```salida
Ana
1995
```

`let nombre = "Ana"` se lee "sea `nombre` igual a `"Ana"`". A partir de esa línea, cada vez que escribas `nombre`, Swift usará el valor guardado. A un dato guardado con `let` se le llama **constante**: una vez guardado, no se puede cambiar.

## `var`: un dato que sí cambia

Si el dato tiene que cambiar mientras el programa corre, usa `var`:

```swift title="puntos.swift"
var puntos = 0
print(puntos)

puntos = 10
print(puntos)

puntos = puntos + 5
print(puntos)
```

```salida
0
10
15
```

A un dato guardado con `var` se le llama **variable**. Fíjate en dos cosas:

- `var` solo se escribe **la primera vez**, al crearla. Para cambiarla después basta con el nombre y un `=`.
- `puntos = puntos + 5` no es una ecuación matemática: significa "calcula `puntos + 5` con el valor que tiene ahora (`10`) y guarda el resultado en `puntos`".

## Si intentas cambiar una constante

```swift title="error.swift" falla
let edad = 30
edad = 31
```

```salida
error.swift:2:1: error: cannot assign to value: 'edad' is a 'let' constant
```

Es el error que viste en la lección de errores, y ahora sabes exactamente qué significa. El compilador incluso te sugiere la solución: cambiar `let` por `var`.

## ¿Cuándo usar cada una?

La regla de Swift es sencilla: **usa `let` siempre, y cambia a `var` solo si de verdad el valor tiene que cambiar.**

Parece una manía, pero tiene una razón poderosa: cuando lees `let`, sabes que ese valor será el mismo en todo el programa, y no tienes que buscar en cien líneas si alguien lo modificó. Menos cosas que cambian significa menos sitios donde puede esconderse un error.

> [!consejo] Swift te avisa
>
> Si declaras algo con `var` y nunca lo cambias, el compilador te da una advertencia: *variable was never mutated; consider changing to 'let' constant*. Hazle caso.

## Cómo nombrar tus datos

Las reglas obligatorias:

- Un nombre puede tener letras, números y guiones bajos, pero **no puede empezar por un número**: `jugador1` sí, `1jugador` no.
- **No puede tener espacios**: `nombre completo` no es un nombre válido.
- **Mayúsculas y minúsculas cuentan**: `edad` y `Edad` son dos cosas distintas.
- No puedes usar las palabras reservadas del lenguaje, como `let`, `var` o `if`.

Y la costumbre que sigue todo el mundo en Swift, llamada *camelCase*: todo en minúsculas, y si el nombre tiene varias palabras, cada palabra nueva empieza con mayúscula, sin espacios ni guiones: `nombreCompleto`, `precioConDescuento`, `anioDeNacimiento`.

> [!aviso] Evita acentos y eñes en los nombres
>
> Swift los admite (`let año = 2026` compila), pero mezclan mal con el teclado de otras personas y con muchas herramientas. Escribe `anio` o `year`. Dentro de los textos entre comillas sí puedes poner todos los acentos que quieras.

**Elige nombres que expliquen qué guardan.** `let p = 120` no le dice nada a nadie; `let precioEnPesos = 120` se explica solo. Dentro de un mes, la persona que lea tu código serás tú.

## Varias a la vez

Puedes usar una constante para calcular otra:

```swift title="edad.swift"
let anioActual = 2026
let anioDeNacimiento = 1995
let edad = anioActual - anioDeNacimiento

print("Edad:", edad)
```

```salida
Edad: 31
```

> [!resumen] En resumen
>
> `let` guarda una constante, que no puede cambiar; `var` guarda una variable, que sí. Usa `let` por defecto y `var` solo cuando el valor deba cambiar. Los nombres van en *camelCase*, no empiezan por número, no tienen espacios y deben explicar qué guardan.

> [!ejercicio] Practica
>
> 1. Crea `01-variables.swift` con constantes para tu nombre, tu ciudad y tu año de nacimiento, e imprímelas.
> 2. Calcula tu edad en una constante a partir del año actual y el de nacimiento.
> 3. Crea una variable `vidas` que empiece en 3. Réstale 1 dos veces, imprimiendo su valor después de cada cambio.
> 4. Cambia `vidas` de `var` a `let` y lee el error. Vuelve a dejarla como estaba.
> 5. ¿Cuáles de estos nombres son válidos? `precioFinal`, `2jugadores`, `nombre_usuario`, `mi edad`, `var`. Compruébalo en el código.

> [!nota] Esta lección en Kotlin
>
> [Constantes y variables](/cursos/kotlin/fundamentos/constantes-y-variables.html): lo mismo con `val` y `var`.
