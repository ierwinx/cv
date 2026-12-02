---
titulo: "Cadenas de texto"
resumen: "Crear textos, unirlos con `+`, meter valores dentro con las plantillas `$nombre` y `${…}`, los caracteres especiales y los textos de varias líneas."
minutos: 12
orden: 4
---

Casi todo lo que una app enseña a una persona es texto: un saludo, un precio, un mensaje de error. En Kotlin, los textos son del tipo `String`, y se les llama **cadenas** (de caracteres).

## Unir textos con `+`

```kotlin title="Unir.kt"
fun main() {
    val nombre = "Ana"
    val apellido = "López"
    val completo = nombre + " " + apellido

    println(completo)
}
```

```salida
Ana López
```

Fíjate en el `" "` del medio: sin él, saldría `AnaLópez`. El `+` pega exactamente lo que le das, sin añadir nada.

También funciona el atajo `+=`, que añade al final de una variable:

```kotlin title="Anadir.kt"
fun main() {
    var mensaje = "Hola"
    mensaje += ", ¿qué tal?"
    println(mensaje)
}
```

```salida
Hola, ¿qué tal?
```

## Meter valores dentro: las plantillas

Unir con `+` se complica en cuanto hay números: hay que vigilar los espacios y los paréntesis. Para eso existe una herramienta mucho mejor, las **plantillas de texto** (*string templates*): escribes `$` seguido del nombre de un valor dentro del texto, y Kotlin lo sustituye. Si lo que quieres meter es una cuenta, va entre llaves: `${…}`.

```kotlin title="Plantillas.kt"
fun main() {
    val nombre = "Ana"
    val edad = 31

    println("$nombre tiene $edad años")
    println("El año que viene tendrá ${edad + 1}")
}
```

```salida
Ana tiene 31 años
El año que viene tendrá 32
```

- `$nombre` vale para un nombre solo.
- `${ }` vale para cualquier cosa que dé un valor: una cuenta, una llamada, lo que sea. Kotlin lo calcula y lo convierte en texto.

> [!consejo] Usa plantillas casi siempre
>
> Son más legibles que encadenar `+`, funcionan con cualquier tipo y no te obligan a acordarte de los espacios entre trozos. A partir de ahora las usaremos en todo el curso. Reserva `+` para cuando unas textos que ya tienes guardados.

> [!aviso] El signo `$` en un texto
>
> Como `$` tiene este significado especial, si quieres escribir un signo de pesos o dólares **seguido de un nombre** tienes que escaparlo: `"\$precio"` imprime `$precio` literalmente. Seguido de un número no hace falta: `"Cuesta $100"` funciona tal cual, porque un nombre nunca empieza por un número.

## Caracteres especiales

Algunos caracteres no se pueden escribir tal cual dentro de unas comillas. Se escriben con una barra invertida `\` delante, y se llaman **secuencias de escape**:

| Escribes | Obtienes |
| --- | --- |
| `\n` | Un salto de línea |
| `\t` | Un tabulador |
| `\"` | Unas comillas dobles, sin cerrar el texto |
| `\\` | Una barra invertida |
| `\$` | Un signo `$` que no es plantilla |

```kotlin title="Escapes.kt"
fun main() {
    println("Línea uno\nLínea dos")
    println("Nombre:\tAna")
    println("Ella dijo: \"hola\"")
}
```

```salida
Línea uno
Línea dos
Nombre:	Ana
Ella dijo: "hola"
```

## Textos de varias líneas

Para un texto largo, en lugar de llenarlo de `\n`, usa **tres comillas** y termina con `.trimIndent()`:

```kotlin title="Varias.kt"
fun main() {
    val ticket = """
        Café americano   45
        Pan dulce        28
        Total            73
    """.trimIndent()

    println(ticket)
}
```

```salida
Café americano   45
Pan dulce        28
Total            73
```

`.trimIndent()` quita la primera y la última línea si están vacías y **la sangría que comparten todas las líneas**. Por eso puedes sangrar el texto para que el código quede ordenado sin que esos espacios aparezcan al imprimir. Sin él, los espacios del principio y las líneas vacías saldrían tal cual.

> [!nota] Dentro de `"""` no hay escapes
>
> En los textos de tres comillas, `\n` se imprime como una barra y una ene, literalmente. Las plantillas con `$` sí funcionan.

## La longitud y el texto vacío

```kotlin title="Longitud.kt"
fun main() {
    val palabra = "murciélago"
    val vacio = ""

    println(palabra.length)
    println(vacio.isEmpty())
}
```

```salida
10
true
```

- `.length` dice cuántos caracteres tiene el texto. Ese punto entre el nombre y `length` significa "de": "el `length` de `palabra`". Lo verás constantemente.
- `.isEmpty()` dice si el texto está vacío (`true`) o no (`false`). Es mejor que comparar con `""`. Lleva paréntesis porque es una función que hace una pregunta; `length`, no, porque es un dato que el texto ya tiene. Esa diferencia la entenderás del todo en el módulo de objetos.

> [!nota] Diferencia con Swift: los emojis
>
> `"🤖".length` da **2**, no 1. Kotlin (como Java) cuenta unidades internas de almacenamiento, y muchos emojis ocupan dos. Swift, en cambio, cuenta lo que una persona consideraría un carácter, y daría 1. Para textos normales, con letras y acentos, los dos coinciden.

## Los textos no cambian

Cuando "modificas" un texto con `+=`, Kotlin en realidad crea uno nuevo y lo guarda en la variable. El texto original no se toca:

```kotlin title="Copias.kt"
fun main() {
    val original = "Hola"
    var copia = original
    copia += " mundo"

    println(original)
    println(copia)
}
```

```salida
Hola
Hola mundo
```

Los `String` de Kotlin son **inmutables**: ninguna operación cambia un texto existente, todas producen uno nuevo. Volverás a esta idea cuando llegues a las listas y los objetos.

> [!resumen] En resumen
>
> Los textos son `String`. `+` y `+=` los unen. Las plantillas `"$nombre"` y `"${cuenta}"` meten valores dentro de un texto y son la forma preferida. `\n`, `\t`, `\"`, `\\` y `\$` escriben caracteres especiales. Las `"""` con `.trimIndent()` crean textos de varias líneas. `.length` da la longitud y `.isEmpty()` dice si está vacío.

> [!ejercicio] Practica
>
> 1. Guarda tu nombre, tu ciudad y tu edad, e imprime una frase que los use todos con plantillas.
> 2. Imprime cuántos años tendrás dentro de 10 años, calculándolo dentro de `${ }`.
> 3. Imprime un mini menú de restaurante de tres líneas usando `"""` y `.trimIndent()`. Prueba también a quitar `.trimIndent()` y compara.
> 4. Imprime la frase `Le dijo "adiós" y se fue` con las comillas incluidas.
> 5. Guarda un precio en `val precio = 120` e imprime `El $precio es 120`, con el texto `$precio` literal.

> [!nota] Esta lección en Swift
>
> [Cadenas de texto](/cursos/swift/fundamentos/cadenas-de-texto.html): la interpolación con `\(…)`.
