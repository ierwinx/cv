---
titulo: "Elegir entre varios casos: switch"
resumen: "Comparar un valor con muchos posibles usando `switch`: varios valores por caso, rangos, `default`, por qué tiene que cubrir todos los casos y cómo usarlo para dar un valor."
minutos: 12
orden: 12
---

Cuando tienes que comparar **un mismo valor** con muchas posibilidades, una cadena de `else if` se vuelve larga y repetitiva. Para eso existe `switch`.

## La forma básica

```swift title="dias.swift"
let dia = 3

switch dia {
case 1:
    print("Lunes")
case 2:
    print("Martes")
case 3:
    print("Miércoles")
case 4:
    print("Jueves")
case 5:
    print("Viernes")
default:
    print("Fin de semana")
}
```

```salida
Miércoles
```

Se lee: "según el valor de `dia`: en caso de que sea 1, imprime Lunes; en caso de que sea 2…". Swift compara `dia` con cada `case` de arriba abajo, ejecuta el **primero** que coincida y sale del `switch`. `default` es el caso "cualquier otro valor".

Volverás a ver las advertencias `will never be executed` de la lección anterior, por el mismo motivo: `dia` es una constante y Swift sabe qué casos no pueden darse. Con un valor que venga de fuera, desaparecen.

Lo mismo con `else if` necesitaría repetir `dia ==` en cada línea. Con `switch`, el valor se escribe una sola vez y cada caso queda alineado y fácil de leer.

## Tiene que cubrir todos los casos

Un `switch` en Swift tiene que ser **exhaustivo**: para cualquier valor posible, algún `case` debe coincidir. Como un `Int` puede valer cualquier número, casi siempre necesitarás `default`:

```swift title="sin-default.swift" falla
let dia = 3

switch dia {
case 1:
    print("Lunes")
}
```

```salida
sin-default.swift:3:1: error: switch must be exhaustive
```

Parece una molestia, pero es una red de seguridad: te obliga a pensar qué pasa con los valores que no esperabas.

## Varios valores en un caso

Separa los valores con comas:

```swift title="tipo-de-dia.swift"
let dia = 6

switch dia {
case 1, 2, 3, 4, 5:
    print("Día laborable")
case 6, 7:
    print("Fin de semana")
default:
    print("Ese día no existe")
}
```

```salida
Fin de semana
```

## Rangos

Un `case` puede ser un **rango** de valores. Swift tiene dos formas de escribirlos:

| Rango | Incluye | Ejemplo |
| --- | --- | --- |
| `a...b` | De `a` a `b`, **los dos incluidos**. | `1...5` es 1, 2, 3, 4 y 5. |
| `a..<b` | De `a` a `b`, **sin incluir `b`**. | `1..<5` es 1, 2, 3 y 4. |

```swift title="rangos.swift"
let nota = 8

switch nota {
case 9...10:
    print("Excelente")
case 7..<9:
    print("Bien")
case 6:
    print("Suficiente")
case 0..<6:
    print("Reprobado")
default:
    print("Nota no válida")
}
```

```salida
Bien
```

Compáralo con la cadena de `else if` de hace dos lecciones: aquí cada caso dice exactamente qué valores cubre, sin depender del orden. Volverás a ver los rangos a fondo en el bloque de bucles.

## Con textos

`switch` funciona con cualquier tipo que se pueda comparar, también `String`:

```swift title="comandos.swift"
let comando = "salir"

switch comando {
case "ayuda":
    print("Comandos: ayuda, jugar, salir")
case "jugar":
    print("¡Empieza la partida!")
case "salir":
    print("Hasta pronto.")
default:
    print("No conozco el comando «\(comando)».")
}
```

```salida
Hasta pronto.
```

## Sin caídas al siguiente caso

En lenguajes como C o Java, si olvidas un `break` al final de un caso, la ejecución "se cae" al siguiente. En Swift no: cada caso termina solo y nunca entra en el de abajo. Por eso no verás `break` al final de cada caso. A cambio, **cada caso debe tener al menos una instrucción**: un `case` vacío no compila.

## `switch` para dar un valor

Igual que `if`, un `switch` puede producir un valor que guardas directamente. Cada caso contiene solo el valor:

```swift title="nombre-del-dia.swift"
let dia = 5

let nombre = switch dia {
case 1: "Lunes"
case 2: "Martes"
case 3: "Miércoles"
case 4: "Jueves"
case 5: "Viernes"
case 6, 7: "Fin de semana"
default: "Desconocido"
}

print(nombre)
```

```salida
Viernes
```

Cuando cada caso es tan corto, puedes ponerlo en la misma línea que su `case`.

> [!consejo] ¿`switch` o `if`?
>
> Usa `switch` cuando compares **un mismo valor** con varias posibilidades concretas o rangos. Usa `if` cuando las condiciones sean distintas entre sí (`if edad >= 18 && tieneEntrada … else if esVip …`). Y cuando aprendas las enumeraciones, en el módulo de objetos, verás que `switch` es donde de verdad brilla.

> [!resumen] En resumen
>
> `switch valor { case …: … default: … }` compara un valor con varios casos y ejecuta el primero que coincide. Tiene que ser exhaustivo (casi siempre con `default`). Un caso puede tener varios valores separados por comas o un rango (`1...5`, `1..<5`). No hay caídas al siguiente caso. Un `switch` puede dar un valor: `let x = switch v { … }`.

> [!ejercicio] Practica
>
> 1. Guarda un número de mes (1 a 12) e imprime su estación del año en el hemisferio norte usando varios valores por caso.
> 2. Clasifica una edad con rangos: 0 a 12 "Niñez", 13 a 17 "Adolescencia", 18 a 64 "Adultez", 65 o más "Vejez". Pista: para "65 o más" puedes usar `case 65...` sin número final.
> 3. Haz un mini menú: según un texto `"cafe"`, `"te"` o `"agua"`, guarda su precio con `let precio = switch …` e imprímelo.
> 4. Quita el `default` de cualquiera de los ejemplos y lee el error.

> [!nota] Esta lección en Kotlin
>
> [Elegir entre varios casos: when](/cursos/kotlin/fundamentos/elegir-entre-varios-casos.html): la versión de Kotlin, que además funciona sin valor.
