---
titulo: "Recorrer y ordenar arrays"
resumen: "Pasar por cada elemento con `for-in`, conocer también su posición con `enumerated()`, calcular totales, máximos y mínimos, ordenar y construir un array nuevo a partir de otro."
minutos: 12
orden: 21
---

Un array casi nunca se usa elemento a elemento con `lista[0]`, `lista[1]`… Lo normal es **recorrerlo**: hacer algo con cada uno de sus elementos. Y para eso ya tienes la herramienta perfecta: `for-in`.

## Un elemento en cada vuelta

```swift title="recorrer.swift"
let invitados = ["Ana", "Luis", "Sofía"]

for invitado in invitados {
    print("Bienvenida/o, \(invitado).")
}
```

```salida
Bienvenida/o, Ana.
Bienvenida/o, Luis.
Bienvenida/o, Sofía.
```

Igual que con un rango o un texto: en cada vuelta, `invitado` toma el siguiente elemento. El bucle da tantas vueltas como elementos tenga el array, ni una más: **no hay forma de salirse de rango**. Por eso, siempre que puedas, recorre el array directamente en lugar de usar índices.

> [!consejo] Nombres en plural y en singular
>
> Una convención que hace el código muy legible: el array en plural (`invitados`) y cada elemento en singular (`invitado`). `for invitado in invitados` se lee solo.

## Con su posición: `enumerated()`

Si además del elemento necesitas su número, usa `enumerated()`:

```swift title="podio.swift"
let podio = ["Ana", "Luis", "Sofía"]

for (indice, nombre) in podio.enumerated() {
    print("\(indice + 1).º lugar: \(nombre)")
}
```

```salida
1.º lugar: Ana
2.º lugar: Luis
3.º lugar: Sofía
```

`enumerated()` da, en cada vuelta, **dos valores a la vez**: la posición y el elemento. Por eso escribes dos nombres entre paréntesis, `(indice, nombre)`. Como las posiciones empiezan en 0, sumamos 1 para mostrarlas a una persona.

## Calcular a partir de un array

El patrón de acumular de los bucles funciona igual aquí:

```swift title="notas.swift"
let notas = [8, 10, 7, 9, 6]
var suma = 0
var aprobadas = 0

for nota in notas {
    suma += nota
    if nota >= 7 {
        aprobadas += 1
    }
}

let promedio = Double(suma) / Double(notas.count)
print("Promedio: \(promedio)")
print("Aprobadas: \(aprobadas) de \(notas.count)")
```

```salida
Promedio: 8.0
Aprobadas: 4 de 5
```

Para el máximo y el mínimo, Swift ya trae funciones hechas:

```swift title="max-min.swift"
let temperaturas = [22, 25, 19, 28, 24]

print(temperaturas.max() ?? 0)
print(temperaturas.min() ?? 0)
```

```salida
28
19
```

Devuelven un opcional: un array vacío no tiene máximo.

## Ordenar

```swift title="ordenar.swift"
let numeros = [5, 2, 9, 1]
let nombres = ["Sofía", "ana", "Luis"]

print(numeros.sorted())
print(numeros.sorted(by: >))
print(Array(numeros.reversed()))
print(nombres.sorted())
print(numeros)
```

```salida
[1, 2, 5, 9]
[9, 5, 2, 1]
[1, 9, 2, 5]
["Luis", "Sofía", "ana"]
[5, 2, 9, 1]
```

- `sorted()` devuelve un array **nuevo** ordenado de menor a mayor; el original no cambia (mira la última línea).
- `sorted(by: >)` ordena de mayor a menor.
- `reversed()` da la vuelta al orden, sin ordenar. Para ahorrar trabajo no crea un array, sino una "vista" al revés del original; `Array(…)` la convierte en un array de verdad para imprimirla.
- Los textos se ordenan por su código: las mayúsculas van **antes** que las minúsculas, por eso "ana" queda al final. Más adelante verás cómo ordenar ignorando mayúsculas.

Si quieres ordenar el propio array (declarado con `var`), usa `sort()` en lugar de `sorted()`. Fíjate en la diferencia de nombre: el verbo en participio (`sorted`, "ordenado") **devuelve uno nuevo**; el verbo a secas (`sort`, "ordena") **cambia el original**. Swift sigue esta regla en todas partes.

## Construir un array nuevo

Otro patrón muy común: recorrer un array y guardar en otro solo algunos elementos, o una versión transformada de cada uno:

```swift title="filtrar.swift"
let precios = [120, 45, 300, 80, 15]
var baratos: [Int] = []
var conIVA: [Int] = []

for precio in precios {
    if precio < 100 {
        baratos.append(precio)
    }
    conIVA.append(precio * 116 / 100)
}

print(baratos)
print(conIVA)
```

```salida
[45, 80, 15]
[139, 52, 348, 92, 17]
```

Es tan común que Swift tiene atajos para hacerlo en una línea (`filter` y `map`). Los verás al final del módulo, cuando sepas qué es un *closure*. Por ahora, el bucle te enseña exactamente qué pasa por dentro.

> [!resumen] En resumen
>
> `for elemento in array` recorre todos los elementos sin riesgo de salirse de rango. `for (i, elemento) in array.enumerated()` da también la posición. Acumula totales con una variable creada antes del bucle. `max()` y `min()` devuelven opcionales. `sorted()` devuelve un array nuevo; `sort()` cambia el original. Para quedarte con algunos elementos, recórrelo y añádelos a un array nuevo.

> [!ejercicio] Practica
>
> 1. Con un array de gastos del mes, calcula el total, el gasto más grande y cuántos superan los 500.
> 2. Imprime una lista numerada de tus cinco películas favoritas, de la 1 a la 5.
> 3. Con un array de palabras, crea otro con solo las que tienen más de 4 letras.
> 4. Ordena una lista de nombres e imprímela de la Z a la A.
> 5. Pide cinco números a la persona, guárdalos en un array y luego muéstralos ordenados junto con su promedio.

> [!nota] Esta lección en Kotlin
>
> [Recorrer y ordenar listas](/cursos/kotlin/fundamentos/recorrer-listas.html): `withIndex()`, `sum()`, `maxOrNull()` y `sorted()`.
