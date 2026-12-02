---
titulo: "Transformar colecciones: map, filter y reduce"
resumen: "Las funciones que convierten bucles de cinco líneas en una: `map`, `filter`, `reduce`, `sorted(by:)`, `first(where:)`, `contains(where:)`, `count(where:)` y cómo encadenarlas."
minutos: 13
orden: 28
---

En la lección de recorrer arrays construiste arrays nuevos con un bucle: un array vacío, un `for`, un `if`, un `append`. Te dijimos que había atajos. Ahora que sabes qué es un closure, ya puedes usarlos. Son de lo que más vas a escribir en Swift.

## `map`: transformar cada elemento

```swift title="map.swift"
let precios = [120, 45, 300]

let conIVA = precios.map { $0 * 116 / 100 }
let etiquetas = precios.map { "$\($0)" }

print(conIVA)
print(etiquetas)
```

```salida
[139, 52, 348]
["$120", "$45", "$300"]
```

`map` recorre el array, aplica el closure a cada elemento y devuelve un **array nuevo** con los resultados, en el mismo orden. Es exactamente la función `aplicar` que escribiste en la lección anterior… pero ya viene hecha. El resultado puede ser de otro tipo: de `[Int]` a `[String]`, por ejemplo.

## `filter`: quedarse con algunos

```swift title="filter.swift"
let precios = [120, 45, 300, 80, 15]

let baratos = precios.filter { $0 < 100 }
print(baratos)
```

```salida
[45, 80, 15]
```

`filter` recibe un closure que responde `true` o `false` para cada elemento, y devuelve un array con los que dieron `true`. Compara con lo que escribiste hace unas lecciones:

```swift
var baratos: [Int] = []
for precio in precios {
    if precio < 100 {
        baratos.append(precio)
    }
}
```

Cinco líneas y una variable contra una línea y una constante. Y `filter` **dice** lo que hace.

## `reduce`: combinar todo en un valor

```swift title="reduce.swift"
let precios = [120, 45, 300]

let total = precios.reduce(0) { acumulado, precio in
    acumulado + precio
}
let totalCorto = precios.reduce(0, +)

print(total)
print(totalCorto)
```

```salida
465
465
```

`reduce` empieza con un valor inicial (`0`) y va combinándolo con cada elemento: `0 + 120 = 120`, `120 + 45 = 165`, `165 + 300 = 465`. Es el patrón de acumular, en una línea. La forma corta `reduce(0, +)` funciona porque `+` es, en el fondo, una función que recibe dos números y devuelve uno.

## Buscar y preguntar

| Escribes | Devuelve |
| --- | --- |
| `lista.first(where: { … })` | El primer elemento que cumple la condición, o `nil`. |
| `lista.contains(where: { … })` | `true` si **alguno** la cumple. |
| `lista.allSatisfy { … }` | `true` si **todos** la cumplen. |
| `lista.count(where: { … })` | Cuántos la cumplen. |

```swift title="preguntar.swift"
let edades = [15, 22, 17, 34, 19]

print(edades.first(where: { $0 >= 18 }) ?? 0)
print(edades.contains(where: { $0 < 16 }))
print(edades.allSatisfy { $0 > 10 })
print(edades.count(where: { $0 >= 18 }))
```

```salida
22
true
true
3
```

## Ordenar con tu propio criterio

`sorted()` ordena de menor a mayor. Con `sorted(by:)` decides tú cuándo un elemento va antes que otro: el closure recibe dos elementos y responde `true` si el primero debe ir delante.

```swift title="ordenar.swift"
let nombres = ["Sofía", "ana", "Luis", "Bea"]

print(nombres.sorted { $0.count < $1.count })
print(nombres.sorted { $0.lowercased() < $1.lowercased() })
```

```salida
["ana", "Bea", "Luis", "Sofía"]
["ana", "Bea", "Luis", "Sofía"]
```

La primera ordena por longitud; la segunda, alfabéticamente sin importar mayúsculas (la promesa pendiente de la lección de ordenar). Aquí, por casualidad, coinciden. Fíjate en `$0` y `$1`: el primer y el segundo elemento que se comparan.

## Encadenar

Como cada una devuelve un array nuevo, puedes encadenarlas. Se leen de arriba abajo como una receta:

```swift title="encadenar.swift"
let notas = [8, 4, 10, 6, 9, 5]

let resultado = notas
    .filter { $0 >= 6 }
    .sorted(by: >)
    .map { "⭐ \($0)" }

print(resultado)
```

```salida
["⭐ 10", "⭐ 9", "⭐ 8", "⭐ 6"]
```

"Toma las notas, quédate con las aprobadas, ordénalas de mayor a menor y ponles una estrella". Escribir cada paso en su línea, empezando por el punto, hace la cadena muy fácil de leer.

> [!consejo] ¿Bucle o `map`/`filter`?
>
> Para transformar, filtrar o resumir un array, `map`, `filter` y `reduce` son más claros y menos propensos a errores. Para lo que tenga varios pasos con `break`, entrada de la persona o muchas condiciones, un `for` sigue siendo perfectamente válido. No es una competición: elige lo que se lea mejor.

> [!resumen] En resumen
>
> `map` transforma cada elemento; `filter` se queda con los que cumplen una condición; `reduce(inicial) { … }` los combina en un valor. `first(where:)`, `contains(where:)`, `allSatisfy` y `count(where:)` responden preguntas. `sorted(by:)` ordena con tu criterio. Todas devuelven algo nuevo sin tocar el original, así que se pueden encadenar.

> [!ejercicio] Practica
>
> 1. Con `[3, 7, 2, 9]`, obtén sus cuadrados con `map` y súmalos con `reduce`.
> 2. Con un array de palabras, quédate con las que empiezan por "a" (`hasPrefix`) y pásalas a mayúsculas, en una cadena.
> 3. Con un array de precios, comprueba si **todos** son menores que 1000 y cuántos superan 200.
> 4. Ordena una lista de nombres por longitud, de la más larga a la más corta.
> 5. Reescribe con `filter`, `map` y `reduce` el ejercicio de gastos de la lección "Recorrer y ordenar arrays".

> [!nota] Esta lección en Kotlin
>
> [Transformar colecciones: map, filter y fold](/cursos/kotlin/fundamentos/transformar-colecciones.html): las mismas funciones con `it`.
