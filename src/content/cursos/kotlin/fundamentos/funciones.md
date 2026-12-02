---
titulo: "Funciones"
resumen: "Agrupar código con un nombre para reutilizarlo: declarar y llamar funciones con `fun`, pasarles datos con parámetros y recibir un resultado con su tipo y `return`."
minutos: 13
orden: 24
---

Llevas todo el módulo usando funciones que otros escribieron: `println`, `readln`, `toIntOrNull()`, `sorted()`. Y una que escribiste tú en cada programa: `main`. Ahora vas a escribir las tuyas. Una **función** es un trozo de código con nombre: lo escribes una vez y lo usas (lo **llamas**) todas las veces que quieras. Es la herramienta más importante para que un programa no se convierta en un muro de código imposible de leer.

## Tu primera función

```kotlin title="Saludo.kt"
fun saludar() {
    println("¡Hola!")
    println("Bienvenida/o al curso.")
}

fun main() {
    saludar()
    saludar()
}
```

```salida
¡Hola!
Bienvenida/o al curso.
¡Hola!
Bienvenida/o al curso.
```

- `fun` anuncia que vas a declarar una función. Exactamente igual que `fun main()`.
- `saludar` es su nombre. Como las variables, en `camelCase`, y mejor si es un **verbo**: las funciones *hacen* cosas.
- Los paréntesis `()` van vacíos porque, de momento, no recibe datos.
- Entre llaves, el **cuerpo**: lo que se ejecuta cada vez que la llamas.

Las funciones se declaran **fuera** de `main`, al mismo nivel. Declarar la función **no la ejecuta**: solo le enseña a Kotlin qué hacer cuando la llames. Se ejecuta en cada `saludar()`. Por eso el saludo sale dos veces. El orden en el archivo no importa: `saludar` podría estar debajo de `main` y funcionaría igual.

> [!aviso] En el proyecto `Fundamentos`, pon `private` delante
>
> Cada archivo de tu proyecto tiene su propio `main`, y eso Kotlin lo permite. Pero el resto de funciones se comparten entre **todos** los archivos del proyecto: si dos archivos declaran la misma función (dos `saludar()`), el proyecto entero deja de compilar con `error: conflicting overloads`, y no podrás ejecutar ningún archivo.
>
> La solución es escribir **`private fun`**: así la función solo existe dentro de su archivo. Los ejemplos de esta lección no lo llevan para no distraerte, pero en tu proyecto escribe `private fun saludar()`. Verás `private` a fondo en el módulo de objetos.

## Parámetros: darle datos

Una función es mucho más útil si puede trabajar con datos distintos cada vez. Los datos que recibe se llaman **parámetros** y se declaran entre los paréntesis, con su nombre y su tipo:

```kotlin title="Parametros.kt"
fun saludar(nombre: String) {
    println("¡Hola, $nombre!")
}

fun mostrarPrecio(producto: String, precio: Int) {
    println("$producto: $$precio")
}

fun main() {
    saludar("Ana")
    saludar("Luis")
    mostrarPrecio("Café", 45)
}
```

```salida
¡Hola, Ana!
¡Hola, Luis!
Café: $45
```

Al llamarla, pasas los valores entre paréntesis: `saludar("Ana")`. Dentro de la función, `nombre` vale "Ana" en la primera llamada y "Luis" en la segunda. Si hay varios parámetros, se separan con comas y se pasan **en el mismo orden**. (Fíjate en `$$precio`: el primer `$` se imprime tal cual y el segundo introduce la variable.)

Si te falta un valor, Kotlin te lo dice:

```salida
error: no value passed for parameter 'nombre'.
```

> [!nota] Parámetro y argumento
>
> Verás estas dos palabras. El **parámetro** es el nombre que aparece en la declaración (`nombre`); el **argumento** es el valor concreto que pasas al llamarla (`"Ana"`). En la práctica, mucha gente usa las dos como sinónimos.

## Devolver un resultado

Muchas funciones calculan algo y te lo **devuelven** para que lo uses. Se indica el tipo del resultado con dos puntos después de los paréntesis y se entrega con `return`:

```kotlin title="Devolver.kt"
fun precioConIva(precio: Int): Int {
    val total = precio * 116 / 100
    return total
}

fun main() {
    val cafe = precioConIva(45)
    val pan = precioConIva(25)

    println(cafe)
    println(pan)
    println(precioConIva(100) + 10)
}
```

```salida
52
29
126
```

`: Int` se lee "devuelve un `Int`". La llamada `precioConIva(45)` **se convierte** en el valor devuelto, así que puedes guardarlo, imprimirlo o usarlo en una operación, igual que `"42".toInt()` o `"hola".length`.

`return` hace dos cosas: entrega el valor **y termina la función** en ese momento. Si una función promete devolver algo, todos los caminos tienen que llegar a un `return`:

```kotlin title="SinReturn.kt" falla
fun signo(numero: Int): String {
    if (numero > 0) {
        return "positivo"
    }
}
```

```salida
SinReturn.kt:5:1: error: missing return statement.
```

¿Y si `numero` es negativo? La función no sabría qué devolver. Añade un `return` al final y el error desaparece.

> [!consejo] Funciones de una sola expresión
>
> Si la función solo calcula y devuelve una cosa, puedes escribirla con `=`, sin llaves ni `return`. Kotlin deduce incluso el tipo de retorno:
>
> ```kotlin
> fun doble(numero: Int) = numero * 2
> ```
>
> Es muy habitual en Kotlin.

## Los parámetros son `val`

Dentro de la función, un parámetro es como un `val`: no puedes cambiarlo. Si necesitas modificar el valor, cópialo en un `var`:

```kotlin title="ParametroVal.kt" falla
fun cuentaAtras(desde: Int) {
    desde -= 1
}
```

```salida
ParametroVal.kt:2:5: error: 'val' cannot be reassigned.
```

## Las funciones trabajan con lo que reciben

Una regla que te ahorrará muchos problemas: **una función recibe lo que necesita por sus parámetros y entrega lo que produce con `return`**. No modifica variables de fuera.

```kotlin title="SinGlobal.kt"
fun sumarUno(total: Int) = total + 1

fun main() {
    var total = 0
    total = sumarUno(total)
    total = sumarUno(total)
    println(total)
}
```

```salida
2
```

Kotlin te permitiría declarar un `var` fuera de `main` y cambiarlo desde cualquier función, pero es mala idea: en cuanto el programa crece, nadie sabe quién cambió qué. (Swift 6, de hecho, ni siquiera lo permite en sus archivos sueltos.)

## Por qué usar funciones

- **No repites código.** Si el IVA cambia, lo corriges en un solo sitio.
- **Pones nombre a las ideas.** `precioConIva(45)` dice qué hace; `45 * 116 / 100` obliga a pensar.
- **Divides un problema grande en pequeños.** Cada función hace una cosa y se prueba por separado.

> [!resumen] En resumen
>
> `fun nombre(parametro: Tipo): TipoDeResultado { … }` declara una función, fuera de `main`; `nombre(valor)` la llama. Los parámetros son `val` dentro de la función. `return` entrega el resultado y termina la función, y todos los caminos deben llegar a uno. Una función de una sola expresión se escribe con `=`. Las funciones reciben datos por parámetro y devuelven resultados, sin cambiar variables de fuera.

> [!ejercicio] Practica
>
> 1. Escribe `fun imprimirLinea()` que imprima 20 guiones, y úsala para separar secciones de un programa.
> 2. Escribe `fun area(ancho: Int, alto: Int): Int` y úsala para calcular el área de tres habitaciones y su suma.
> 3. Escribe `fun esPar(numero: Int) = numero % 2 == 0` y úsala dentro de un `for` del 1 al 10.
> 4. Escribe `fun calificacion(nota: Int): String` que devuelva "Excelente", "Bien", "Suficiente" o "Reprobado" con un `when`.
> 5. Escribe `fun maximo(a: Int, b: Int): Int` sin usar `max`.

> [!nota] Esta lección en Swift
>
> [Funciones](/cursos/swift/fundamentos/funciones.html): `func`, parámetros con nombre y el tipo de retorno con `->`.
