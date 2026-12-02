---
titulo: "Tipos de datos"
resumen: "Qué es un tipo, los cinco básicos de Swift (`Int`, `Double`, `Bool`, `String` y `Character`), cómo los deduce Swift solo y cuándo escribirlos tú."
minutos: 11
orden: 2
---

En la lección de "Probar código al momento" viste que la consola de Swift contestaba cosas como `$R0: Int = 4`. Ese `Int` es el **tipo** del dato. Todo dato en Swift tiene uno, y entenderlo es la llave del resto del curso.

## Qué es un tipo

El tipo dice **qué clase de dato es** y, por tanto, **qué se puede hacer con él**. Un número se puede multiplicar; un texto, no. Un texto se puede pasar a mayúsculas; un número, no. Swift necesita saber el tipo de cada dato para comprobar, antes de ejecutar nada, que todo lo que haces con él tiene sentido.

## Los cinco tipos básicos

| Tipo | Qué guarda | Ejemplos |
| --- | --- | --- |
| `Int` | Números enteros, positivos o negativos. | `42`, `-7`, `0` |
| `Double` | Números con decimales. | `3.14`, `-0.5`, `2.0` |
| `Bool` | Verdadero o falso. Solo esos dos valores. | `true`, `false` |
| `String` | Texto, de cualquier longitud. | `"Hola"`, `""`, `"🐦"` |
| `Character` | Un único carácter. | `"A"`, `"ñ"`, `"🍎"` |

```swift title="tipos.swift"
let edad = 31
let altura = 1.68
let tieneMascota = true
let ciudad = "Monterrey"

print(type(of: edad))
print(type(of: altura))
print(type(of: tieneMascota))
print(type(of: ciudad))
```

```salida
Int
Double
Bool
String
```

`type(of:)` te dice el tipo de cualquier dato. Úsalo siempre que dudes.

> [!nota] Los decimales llevan punto
>
> En Swift, como en casi todos los lenguajes, los decimales se escriben con **punto**, no con coma: `1.68`, no `1,68`. Y `2.0` es un `Double`, mientras que `2` es un `Int`: el punto decimal basta para cambiar el tipo.

## Swift deduce el tipo solo

Fíjate en que en ningún momento escribiste `Int` ni `String`: Swift lo **dedujo** mirando el valor. `31` no tiene decimales, así que es `Int`; `"Monterrey"` va entre comillas, así que es `String`. A esto se le llama **inferencia de tipos**, y es la razón de que el código de Swift sea tan limpio.

## Escribir el tipo tú mismo

A veces quieres decirlo explícitamente. Se hace con dos puntos después del nombre:

```swift title="anotaciones.swift"
let precio: Double = 100
let inicial: Character = "E"
let nombre: String = "Erwin"

print(precio)
print(inicial)
print(nombre)
```

```salida
100.0
E
Erwin
```

Hay dos casos en los que **necesitas** escribirlo:

- **Cuando la deducción no es la que quieres.** Sin `: Double`, `100` sería un `Int`. Con la anotación, Swift lo guarda como `100.0`.
- **Para `Character`.** Un solo carácter entre comillas se deduce como `String`, porque es lo más habitual. Si quieres un `Character`, tienes que pedirlo.

A esa indicación se le llama **anotación de tipo**. La de `nombre: String` sobra, porque Swift lo deduciría igual; no pasa nada por ponerla, pero el estilo de Swift es omitir lo evidente.

## Un dato no cambia de tipo

Una vez que un dato tiene un tipo, lo tiene para siempre. Una variable `Int` puede cambiar de **valor**, pero no de **tipo**:

```swift title="error.swift" falla
var edad = 31
edad = "treinta y dos"
```

```salida
error.swift:2:8: error: cannot assign value of type 'String' to type 'Int'
```

Esto se llama **tipado estático**, y es una de las mayores ayudas de Swift: te asegura que `edad` siempre será un número, en cualquier línea del programa, sin tener que comprobarlo.

## `Bool`: verdadero o falso

`Bool` (de *booleano*) parece el más aburrido, pero es el que hace que los programas tomen decisiones. Lo verás a fondo en el bloque de condiciones. De momento, quédate con que solo hay dos valores posibles, `true` y `false`, y que se escriben sin comillas.

## ¿Y otros tipos de números?

Existen más: `Float` (decimales con menos precisión), `Int8`, `UInt` (enteros sin signo)… Son para casos especiales, como hablar con hardware o ahorrar memoria en cantidades enormes de datos. **Usa `Int` para enteros y `Double` para decimales**, salvo que tengas un motivo concreto. Es lo que hace la propia Apple en sus APIs.

> [!resumen] En resumen
>
> Cada dato tiene un tipo que dice qué es y qué se puede hacer con él. Los básicos son `Int`, `Double`, `Bool`, `String` y `Character`. Swift deduce el tipo a partir del valor; puedes indicarlo con `: Tipo` cuando la deducción no es la que quieres. Un dato nunca cambia de tipo.

> [!ejercicio] Practica
>
> 1. Crea constantes para tu peso, tu nombre, tu inicial (como `Character`) y si te gusta el café (`Bool`). Imprime el tipo de cada una con `type(of:)`.
> 2. Escribe `let a = 5` y `let b = 5.0`. Imprime sus tipos. ¿Por qué son distintos?
> 3. Declara `let temperatura: Double = 25` e imprímela. ¿Qué aparece y por qué?
> 4. Intenta guardar `"5"` (con comillas) en una variable que empezó siendo `Int`. Lee el error con atención.

> [!nota] Esta lección en Kotlin
>
> [Tipos de datos](/cursos/kotlin/fundamentos/tipos-de-datos.html): `Int`, `Double`, `Boolean`, `String` y `Char`.
