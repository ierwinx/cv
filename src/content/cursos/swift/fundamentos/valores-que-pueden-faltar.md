---
titulo: "Valores que pueden faltar: opcionales"
resumen: "Qué es un opcional (`Int?`, `String?`), qué significa `nil`, por qué Swift no te deja usar un opcional como si nada y cómo dar un valor por defecto con `??`."
minutos: 12
orden: 13
---

En la lección de conversiones apareció un problema: `Int("hola")` no puede dar ningún número. Swift lo resolvió devolviendo algo que *quizá* contiene un `Int`. Ese "quizá" tiene nombre: **opcional**. Es una de las ideas que hacen a Swift más seguro que casi cualquier otro lenguaje, y la usarás todos los días.

## El problema: datos que a veces no existen

Piensa en estos datos:

- El segundo apellido de una persona. Hay quien no tiene.
- El número que alguien escribió en un formulario. Puede haber escrito letras.
- La foto de perfil de un usuario. Quizá no subió ninguna.

En todos, **"no hay valor" es una respuesta perfectamente válida**, y el programa tiene que estar preparado para ella. Muchos lenguajes la representan con un valor especial que puede aparecer en cualquier variable, en cualquier momento, y que hace que el programa se caiga si lo usas sin darte cuenta. Es tan problemático que su propio inventor lo llamó "el error de los mil millones de dólares".

Swift lo resuelve de otra forma: **solo los tipos marcados como opcionales pueden estar vacíos**, y el compilador no te deja olvidarlo.

## Un opcional es una caja

Imagina una caja que puede contener un valor o estar vacía. Eso es un opcional. Se escribe con un `?` detrás del tipo:

| Tipo | Puede contener |
| --- | --- |
| `Int` | Siempre un número. |
| `Int?` | Un número **o nada**. |
| `String` | Siempre un texto (aunque sea `""`). |
| `String?` | Un texto **o nada**. |

"Nada" se escribe `nil`:

```swift title="opcionales.swift"
var apodo: String? = nil
print(apodo == nil)

apodo = "Anita"
print(apodo == nil)
```

```salida
true
false
```

`apodo` empieza vacío y luego recibe un valor. Fíjate en que hay que escribir el tipo, `String?`: con un `nil` a secas, Swift no podría deducir qué clase de dato iría en la caja.

> [!nota] `nil` no es cero ni texto vacío
>
> `0` es un número. `""` es un texto que no tiene letras. `nil` es **la ausencia de valor**: la caja está vacía. Un `Int?` que vale `0` contiene un número; uno que vale `nil`, no contiene nada.

## Los tipos normales nunca están vacíos

Un `String` sin `?` **siempre** tiene un texto. Swift no te deja ponerle `nil`:

```swift title="no-opcional.swift" falla
var nombre: String = nil
```

```salida
no-opcional.swift:1:22: error: 'nil' cannot initialize specified type 'String'
```

Esta es la gran ventaja: cuando ves un `String`, un `Int` o un `Double`, **sabes** que tiene valor. Solo tienes que preocuparte de los que llevan `?`.

## Un opcional no se usa como si nada

```swift title="sin-abrir.swift" falla
let numero = Int("42")
let siguiente = numero + 1
```

```salida
sin-abrir.swift:2:17: error: value of optional type 'Int?' must be unwrapped to a value of type 'Int'
```

`numero` es un `Int?`: una caja. No puedes sumarle 1 a una caja, porque podría estar vacía. Swift te obliga a **abrirla** primero (en inglés, *unwrap*, "desenvolver"). Mira lo que hay dentro de verdad:

```swift title="la-caja.swift"
let numero = Int("42")
print(type(of: numero))
print(numero)
```

```salida
Optional<Int>
Optional(42)
```

El tipo es `Optional<Int>` (que es lo mismo que `Int?`, escrito largo) y al imprimirlo se ve la caja: `Optional(42)`. Swift incluso te dará una advertencia por imprimir un opcional tal cual, porque casi nunca es lo que quieres mostrar a una persona.

## Abrir con un valor por defecto: `??`

La forma más sencilla de abrir un opcional es decir qué usar si está vacío. Ya lo viste en la lección de conversiones:

```swift title="por-defecto.swift"
let escrito = "doce"
let cantidad = Int(escrito) ?? 1

let apodo: String? = nil
let saludo = "Hola, \(apodo ?? "amigo")"

print(cantidad)
print(saludo)
```

```salida
1
Hola, amigo
```

`a ?? b` se lee "`a`, y si está vacío, `b`". El resultado ya **no** es opcional: es un `Int` o un `String` normal, listo para usar. Tiene sentido cuando existe un valor por defecto razonable. Cuando no lo hay (no tiene sentido inventarse una edad), necesitas las herramientas de la lección siguiente.

## El atajo peligroso: `!`

Existe una forma de abrir la caja a la fuerza: un `!` detrás del opcional. Si la caja tiene algo, te lo da; si está vacía, **el programa se detiene**:

```salida
Fatal error: Unexpectedly found nil while unwrapping an Optional value
```

"Se encontró `nil` inesperadamente al abrir un opcional". Es uno de los errores más comunes en las apps de iPhone que se cierran solas. **En este curso no usaremos `!` para abrir opcionales**: siempre hay una forma segura, y la verás en la siguiente lección.

> [!resumen] En resumen
>
> Un opcional (`Int?`, `String?`) es una caja que puede tener un valor o estar vacía (`nil`). Los tipos sin `?` nunca están vacíos. Swift no te deja usar un opcional sin abrirlo antes. `??` lo abre dando un valor por defecto. `!` lo abre a la fuerza y detiene el programa si está vacío: evítalo.

> [!ejercicio] Practica
>
> 1. Declara `var segundoApellido: String? = nil` e imprime si está vacío. Dale un valor y vuelve a comprobarlo.
> 2. Convierte `"7"`, `"siete"` y `"7.5"` a `Int` con `?? 0` e imprime los tres resultados. ¿Por qué falla `"7.5"`?
> 3. Imprime `type(of: Double("3.14"))`. ¿Qué tipo es?
> 4. Intenta sumar 1 directamente a `Int("10")` y lee el error. Arréglalo con `??`.

> [!nota] Esta lección en Kotlin
>
> [Valores que pueden faltar: null](/cursos/kotlin/fundamentos/valores-que-pueden-faltar.html): los tipos anulables `Int?` y `String?`, y el operador `?:`.
