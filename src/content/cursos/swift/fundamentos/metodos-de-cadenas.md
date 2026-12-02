---
titulo: "Métodos de cadenas"
resumen: "Mayúsculas y minúsculas, buscar dentro de un texto, reemplazar, recortar espacios, quedarte con un trozo y encadenar varias operaciones."
minutos: 12
orden: 5
---

Un `String` no es solo un texto guardado: trae consigo un montón de operaciones listas para usar. A esas operaciones se las llama **métodos**, y se usan con un punto: `texto.metodo()`.

## Qué es un método

Ya usaste dos cosas con punto: `palabra.count` e `vacio.isEmpty`. Esas eran **propiedades**, datos que el texto ya sabe de sí mismo. Un **método** es parecido, pero hace un trabajo, y por eso lleva paréntesis, como las funciones:

```swift title="metodos.swift"
let saludo = "Hola, Mundo"

print(saludo.uppercased())
print(saludo.lowercased())
print(saludo)
```

```salida
HOLA, MUNDO
hola, mundo
Hola, Mundo
```

Fíjate en la última línea: `saludo` **no ha cambiado**. Los métodos de texto no modifican el original; te **devuelven uno nuevo**. Si quieres conservar el resultado, guárdalo: `let gritando = saludo.uppercased()`.

## Preguntar cosas a un texto

Estos métodos responden con un `Bool`, `true` o `false`:

```swift title="preguntas.swift"
let correo = "ana@ejemplo.com"

print(correo.contains("@"))
print(correo.hasPrefix("ana"))
print(correo.hasSuffix(".mx"))
```

```salida
true
true
false
```

| Método | Pregunta |
| --- | --- |
| `contains(x)` | ¿Aparece `x` en algún sitio del texto? |
| `hasPrefix(x)` | ¿Empieza por `x`? |
| `hasSuffix(x)` | ¿Termina en `x`? |

Todos distinguen mayúsculas de minúsculas: `"Hola".contains("hola")` es `false`. Cuando no quieras distinguirlas, pasa los dos textos a minúsculas antes de comparar: `"Hola".lowercased().contains("hola")`.

## Reemplazar

```swift title="reemplazar.swift"
let frase = "Me gusta el té. El té verde."
print(frase.replacing("té", with: "café"))
```

```salida
Me gusta el café. El café verde.
```

`replacing(_:with:)` cambia **todas** las apariciones. Otra vez, `frase` sigue igual; el resultado es un texto nuevo.

## Quitar espacios de los extremos

Cuando un texto viene de fuera (lo escribe una persona, viene de un archivo), suele traer espacios o saltos de línea de más al principio o al final. Para quitarlos:

```swift title="recortar.swift"
import Foundation

let escrito = "   ana@ejemplo.com  "
let limpio = escrito.trimmingCharacters(in: .whitespacesAndNewlines)

print("[\(escrito)]")
print("[\(limpio)]")
```

```salida
[   ana@ejemplo.com  ]
[ana@ejemplo.com]
```

Los corchetes del `print` son solo para que se vean dónde empiezan y acaban los espacios.

> [!nota] `import Foundation`
>
> `trimmingCharacters(in:)` no viene en Swift "a secas", sino en **Foundation**, la biblioteca básica de Apple que viste en tu primer proyecto. La primera línea, `import Foundation`, la trae a tu archivo. En los proyectos de app siempre está disponible (SwiftUI ya la importa), así que no tendrás que acordarte.

## Quedarte con un trozo

```swift title="trozos.swift"
let palabra = "murciélago"

print(palabra.prefix(3))
print(palabra.suffix(4))
print(String(palabra.reversed()))
print(String(repeating: "ja", count: 3))
```

```salida
mur
lago
ogaléicrum
jajaja
```

| Método | Qué devuelve |
| --- | --- |
| `prefix(n)` | Los primeros `n` caracteres. |
| `suffix(n)` | Los últimos `n` caracteres. |
| `reversed()` | Los caracteres al revés. Va dentro de `String( )` para convertir el resultado otra vez en texto. |
| `String(repeating:count:)` | Un texto repetido varias veces. No es un método de un texto existente, sino una forma de crear uno nuevo. |

> [!nota] ¿Y la letra número 3?
>
> En muchos lenguajes escribes `palabra[3]` para obtener la cuarta letra. En Swift no se puede así, a propósito: como cuenta caracteres "humanos" (una `é` o un emoji son uno solo, aunque ocupen más en memoria), saltar a una posición no es instantáneo, y Swift no quiere esconderte ese coste. Para casi todo te bastarán `prefix` y `suffix`; cuando necesites posiciones concretas, lo veremos.

## Encadenar métodos

Como cada método devuelve un texto nuevo, puedes aplicar otro método sobre el resultado, uno detrás de otro:

```swift title="cadena.swift"
import Foundation

let escrito = "   Ana@Ejemplo.COM "
let normalizado = escrito
    .trimmingCharacters(in: .whitespacesAndNewlines)
    .lowercased()

print(normalizado)
```

```salida
ana@ejemplo.com
```

Se lee de arriba abajo: quita los espacios, luego pasa a minúsculas. Cuando la cadena es larga, poner cada método en su propia línea, empezando por el punto, la hace mucho más legible.

> [!consejo] Descubre métodos con el autocompletado
>
> En Xcode, escribe el nombre de un texto seguido de un punto y espera: aparece la lista de todo lo que puedes hacer con él. Escribe unas letras (`upp`, `rep`, `has`) para filtrar. Es la forma más rápida de descubrir métodos que no conoces.

> [!resumen] En resumen
>
> Los métodos son operaciones que trae un tipo, y se usan con un punto. Los de `String` nunca cambian el original: devuelven un texto nuevo. `uppercased`, `lowercased`, `contains`, `hasPrefix`, `hasSuffix`, `replacing`, `prefix`, `suffix` y `reversed` vienen con Swift; `trimmingCharacters(in:)` necesita `import Foundation`. Puedes encadenar métodos uno tras otro.

> [!ejercicio] Practica
>
> 1. Guarda tu nombre completo y muéstralo en mayúsculas y en minúsculas.
> 2. Comprueba si una URL empieza por `"https"` y si termina en `".com"`.
> 3. Toma la frase `"Swift es difícil"` y reemplaza `"difícil"` por `"divertido"`.
> 4. Un usuario escribió `"  MONTERREY "`. Normalízalo a `"monterrey"` encadenando dos métodos.
> 5. Imprime las tres primeras letras de cada día de la semana en mayúsculas: `LUN`, `MAR`… Pista: `prefix` y luego `uppercased`.

> [!nota] Esta lección en Kotlin
>
> [Métodos de cadenas](/cursos/kotlin/fundamentos/metodos-de-cadenas.html): los mismos métodos, y acceso directo a cada letra.
