---
titulo: "Cadenas de texto"
resumen: "Crear textos, unirlos con `+`, meter valores dentro con la interpolación `\\(…)`, los caracteres especiales y los textos de varias líneas."
minutos: 12
orden: 4
---

Casi todo lo que una app enseña a una persona es texto: un saludo, un precio, un mensaje de error. En Swift, los textos son del tipo `String`, y se les llama **cadenas** (de caracteres).

## Unir textos con `+`

```swift title="unir.swift"
let nombre = "Ana"
let apellido = "López"
let completo = nombre + " " + apellido

print(completo)
```

```salida
Ana López
```

Fíjate en el `" "` del medio: sin él, saldría `AnaLópez`. El `+` pega exactamente lo que le das, sin añadir nada.

También funciona el atajo `+=`, que añade al final de una variable:

```swift title="anadir.swift"
var mensaje = "Hola"
mensaje += ", ¿qué tal?"
print(mensaje)
```

```salida
Hola, ¿qué tal?
```

## Meter valores dentro: la interpolación

Unir con `+` se complica en cuanto hay números, porque Swift no deja sumar un `String` y un `Int` (lo viste en la lección de "Probar código al momento"). Para eso existe una herramienta mucho mejor, la **interpolación**: escribes `\(` y `)` dentro del texto, y entre los paréntesis pones cualquier valor.

```swift title="interpolar.swift"
let nombre = "Ana"
let edad = 31

print("\(nombre) tiene \(edad) años")
print("El año que viene tendrá \(edad + 1)")
```

```salida
Ana tiene 31 años
El año que viene tendrá 32
```

Dentro de `\( )` puede ir cualquier cosa que dé un valor: una constante, una cuenta, lo que sea. Swift lo calcula y lo convierte en texto.

> [!consejo] Usa interpolación casi siempre
>
> Es más legible que encadenar `+`, funciona con cualquier tipo y no te obliga a acordarte de los espacios entre trozos. A partir de ahora la usaremos en todo el curso. Reserva `+` para cuando unas textos que ya tienes guardados.

## Caracteres especiales

Algunos caracteres no se pueden escribir tal cual dentro de unas comillas. Se escriben con una barra invertida `\` delante, y se llaman **secuencias de escape**:

| Escribes | Obtienes |
| --- | --- |
| `\n` | Un salto de línea |
| `\t` | Un tabulador |
| `\"` | Unas comillas dobles, sin cerrar el texto |
| `\\` | Una barra invertida |

```swift title="escapes.swift"
print("Línea uno\nLínea dos")
print("Nombre:\tAna")
print("Ella dijo: \"hola\"")
```

```salida
Línea uno
Línea dos
Nombre:	Ana
Ella dijo: "hola"
```

## Textos de varias líneas

Para un texto largo, en lugar de llenarlo de `\n`, usa **tres comillas**:

```swift title="varias.swift"
let ticket = """
    Café americano   45
    Pan dulce        28
    Total            73
    """

print(ticket)
```

```salida
Café americano   45
Pan dulce        28
Total            73
```

Las reglas son dos: las `"""` de apertura y cierre van **solas en su línea**, y **la sangría de las `"""` de cierre se descuenta** de todas las líneas. Por eso puedes sangrar el texto para que el código quede ordenado sin que esos espacios aparezcan al imprimir.

## La longitud y el texto vacío

```swift title="longitud.swift"
let palabra = "murciélago"
let vacio = ""

print(palabra.count)
print(vacio.isEmpty)
print("🐦".count)
```

```salida
10
true
1
```

- `.count` dice cuántos caracteres tiene el texto. Ese punto entre el nombre y `count` significa "de": "el `count` de `palabra`". Lo verás constantemente.
- `.isEmpty` dice si el texto está vacío (`true`) o no (`false`). Es mejor que comparar con `""`.
- Swift cuenta lo que **una persona** consideraría un carácter: la `é` con tilde es uno, y un emoji también es uno.

## Los textos son valores

Cuando copias un texto en otra variable y cambias una, la otra no se entera:

```swift title="copias.swift"
var original = "Hola"
var copia = original
copia += " mundo"

print(original)
print(copia)
```

```salida
Hola
Hola mundo
```

Parece obvio, pero no en todos los lenguajes ocurre así con todos los tipos. En Swift, `String`, los números y los booleanos se comportan siempre de esta manera; se les llama **tipos de valor**. Volverás a esta idea cuando llegues a las estructuras y las clases.

> [!resumen] En resumen
>
> Los textos son `String`. `+` y `+=` los unen. La interpolación `"\(valor)"` mete cualquier valor dentro de un texto y es la forma preferida. `\n`, `\t`, `\"` y `\\` escriben caracteres especiales. Las `"""` crean textos de varias líneas. `.count` da la longitud y `.isEmpty` dice si está vacío.

> [!ejercicio] Practica
>
> 1. Guarda tu nombre, tu ciudad y tu edad, e imprime una frase que los use todos con interpolación.
> 2. Imprime cuántos años tendrás dentro de 10 años, calculándolo dentro de `\( )`.
> 3. Imprime un mini menú de restaurante de tres líneas usando `"""`.
> 4. Imprime la frase `Le dijo "adiós" y se fue` con las comillas incluidas.
> 5. Guarda una palabra y muestra cuántas letras tiene con una frase como `"murciélago" tiene 10 letras`.

> [!nota] Esta lección en Kotlin
>
> [Cadenas de texto](/cursos/kotlin/fundamentos/cadenas-de-texto.html): las plantillas de texto con `$`.
