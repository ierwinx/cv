---
titulo: "Conversiones entre tipos"
resumen: "Pasar de `Int` a `Double` y al revés, redondear, convertir números en texto y un primer vistazo a convertir texto en número, que necesita algo nuevo."
minutos: 10
orden: 6
---

Ya sabes que Swift nunca convierte un tipo en otro por su cuenta. Esta lección te enseña a hacerlo tú, de forma explícita.

## La forma general: `Tipo(valor)`

Para convertir un valor a otro tipo, escribe el nombre del tipo de destino y, entre paréntesis, el valor:

```swift title="convertir.swift"
let personas = 3
let precio = 99.5

let total = Double(personas) * precio
print(total)
```

```salida
298.5
```

`Double(personas)` no cambia `personas`, que sigue siendo un `Int`: crea un `Double` nuevo con el mismo valor (`3.0`) para usarlo en la cuenta.

## De `Double` a `Int`: cuidado, se corta

```swift title="cortar.swift"
print(Int(3.99))
print(Int(-3.99))
```

```salida
3
-3
```

`Int(3.99)` da `3`, no `4`. Al convertir a entero, **la parte decimal se descarta**, igual que en la división entera. Si lo que quieres es redondear, hazlo antes de convertir:

```swift title="redondear.swift"
let nota = 8.6

print(nota.rounded())
print(Int(nota.rounded()))
print(Int(7.5.rounded()))
```

```salida
9.0
9
8
```

`.rounded()` redondea al entero más cercano (y los `.5` hacia arriba), pero el resultado sigue siendo un `Double`: `9.0`. Para tener un `Int`, conviértelo después.

## De número a texto

Hay dos formas, y ya conoces la mejor:

```swift title="a-texto.swift"
let edad = 31

let texto1 = String(edad)
let texto2 = "\(edad)"

print(texto1 + " años")
print(texto2 + " años")
```

```salida
31 años
31 años
```

`String(edad)` es la conversión explícita; la interpolación hace lo mismo y además te deja añadir texto alrededor. En la práctica usarás casi siempre la interpolación, y `String(...)` cuando necesites el número como texto suelto.

## De texto a número: un problema nuevo

Aquí es donde se pone interesante. Convertir `"42"` en el número `42` parece fácil, pero ¿qué debería pasar con `"hola"`? ¿O con `"cuarenta y dos"`? No hay ningún número que tenga sentido.

```swift title="de-texto.swift"
let bien = Int("42")
let mal = Int("hola")

print(bien ?? 0)
print(mal ?? 0)
```

```salida
42
0
```

`Int("42")` **puede fallar**, y Swift te obliga a tenerlo en cuenta: no te da un `Int`, sino algo que *quizá* contiene un `Int`. Por eso aparece ese `?? 0` que significa "y si no se pudo, usa `0`". Si lo quitas, Swift te avisa de que estás imprimiendo algo que podría no tener valor.

Ese "quizá" se llama **opcional**, y es una de las ideas más importantes de Swift. Tiene su propio bloque de lecciones después de las condiciones, porque para manejarlo bien necesitas `if`. De momento, quédate con esto: **convertir texto en número siempre puede fallar, y Swift no te deja olvidarlo**.

## Tabla de conversiones

| De | A | Cómo | Ojo |
| --- | --- | --- | --- |
| `Int` | `Double` | `Double(n)` | Siempre funciona. |
| `Double` | `Int` | `Int(d)` | Corta los decimales. Redondea antes si hace falta. |
| Número | `String` | `String(n)` o `"\(n)"` | Siempre funciona. |
| `String` | `Int` o `Double` | `Int(t)`, `Double(t)` | Puede fallar: da un opcional. |

> [!resumen] En resumen
>
> Las conversiones en Swift son explícitas: `Double(n)`, `Int(d)`, `String(n)`. De `Double` a `Int` se cortan los decimales; usa `.rounded()` antes para redondear. De número a texto, la interpolación es lo más cómodo. De texto a número la conversión puede fallar, y Swift te da un opcional que aprenderás a manejar muy pronto.

> [!ejercicio] Practica
>
> 1. Tienes `let minutos = 135`. Calcula las horas con decimales (`2.25`) convirtiendo a `Double`.
> 2. Convierte `4.7` a `Int` cortando y redondeando, e imprime los dos resultados.
> 3. Calcula el 15 % de propina de una cuenta de `847` pesos y muéstrala redondeada a pesos enteros.
> 4. Convierte `"2026"` a `Int` con `?? 0`, súmale 1 e imprime el resultado. Haz lo mismo con `"dos mil"`.

> [!nota] Esta lección en Kotlin
>
> [Conversiones entre tipos](/cursos/kotlin/fundamentos/conversiones-entre-tipos.html): `toDouble()`, `toInt()` y `toIntOrNull()`.
