---
titulo: "Recorrer y ordenar listas"
resumen: "Pasar por cada elemento con `for`, conocer también su posición con `withIndex()`, calcular totales, máximos y mínimos, ordenar y construir una lista nueva a partir de otra."
minutos: 12
orden: 21
---

Una lista casi nunca se usa elemento a elemento con `lista[0]`, `lista[1]`… Lo normal es **recorrerla**: hacer algo con cada uno de sus elementos. Y para eso ya tienes la herramienta perfecta: `for`.

## Un elemento en cada vuelta

```kotlin title="Recorrer.kt"
fun main() {
    val invitados = listOf("Ana", "Luis", "Sofía")

    for (invitado in invitados) {
        println("Bienvenida/o, $invitado.")
    }
}
```

```salida
Bienvenida/o, Ana.
Bienvenida/o, Luis.
Bienvenida/o, Sofía.
```

Igual que con un rango o un texto: en cada vuelta, `invitado` toma el siguiente elemento. El bucle da tantas vueltas como elementos tenga la lista, ni una más: **no hay forma de salirse de rango**. Por eso, siempre que puedas, recorre la lista directamente en lugar de usar índices.

> [!consejo] Nombres en plural y en singular
>
> Una convención que hace el código muy legible: la lista en plural (`invitados`) y cada elemento en singular (`invitado`). `for (invitado in invitados)` se lee solo.

## Con su posición: `withIndex()`

Si además del elemento necesitas su número, usa `withIndex()`:

```kotlin title="Podio.kt"
fun main() {
    val podio = listOf("Ana", "Luis", "Sofía")

    for ((indice, nombre) in podio.withIndex()) {
        println("${indice + 1}.º lugar: $nombre")
    }
}
```

```salida
1.º lugar: Ana
2.º lugar: Luis
3.º lugar: Sofía
```

`withIndex()` da, en cada vuelta, **dos valores a la vez**: la posición y el elemento. Por eso escribes dos nombres entre paréntesis, `(indice, nombre)`. Como las posiciones empiezan en 0, sumamos 1 para mostrarlas a una persona.

## Calcular a partir de una lista

El patrón de acumular de los bucles funciona igual aquí:

```kotlin title="Notas.kt"
fun main() {
    val notas = listOf(8, 10, 7, 9, 6)
    var suma = 0
    var aprobadas = 0

    for (nota in notas) {
        suma += nota
        if (nota >= 7) {
            aprobadas++
        }
    }

    val promedio = suma.toDouble() / notas.size
    println("Promedio: $promedio")
    println("Aprobadas: $aprobadas de ${notas.size}")
}
```

```salida
Promedio: 8.0
Aprobadas: 4 de 5
```

Hacerlo a mano te enseña cómo funciona, pero Kotlin ya trae muchas de estas cuentas hechas:

```kotlin title="Calculos.kt"
fun main() {
    val temperaturas = listOf(22, 25, 19, 28, 24)

    println(temperaturas.sum())
    println(temperaturas.average())
    println(temperaturas.maxOrNull() ?: 0)
    println(temperaturas.minOrNull() ?: 0)
}
```

```salida
118
23.6
28
19
```

`maxOrNull()` y `minOrNull()` devuelven `null` si la lista está vacía. (Existen también `max()` y `min()`, que en ese caso lanzan una excepción.)

## Ordenar

```kotlin title="Ordenar.kt"
fun main() {
    val numeros = listOf(5, 2, 9, 1)
    val nombres = listOf("Sofía", "ana", "Luis")

    println(numeros.sorted())
    println(numeros.sortedDescending())
    println(numeros.reversed())
    println(nombres.sorted())
    println(numeros)
}
```

```salida
[1, 2, 5, 9]
[9, 5, 2, 1]
[1, 9, 2, 5]
[Luis, Sofía, ana]
[5, 2, 9, 1]
```

- `sorted()` devuelve una lista **nueva** ordenada de menor a mayor; la original no cambia (mira la última línea).
- `sortedDescending()` ordena de mayor a menor.
- `reversed()` da la vuelta al orden, sin ordenar.
- Los textos se ordenan por su código: las mayúsculas van **antes** que las minúsculas, por eso "ana" queda al final. Más adelante verás cómo ordenar ignorando mayúsculas.

En una lista mutable puedes ordenar la propia lista con `sort()`. Fíjate en la diferencia de nombre: el participio (`sorted`, "ordenada") **devuelve una nueva**; el verbo a secas (`sort`, "ordena") **cambia la original**. Kotlin sigue esta regla en todas partes.

## Construir una lista nueva

Otro patrón muy común: recorrer una lista y guardar en otra solo algunos elementos, o una versión transformada de cada uno:

```kotlin title="Filtrar.kt"
fun main() {
    val precios = listOf(120, 45, 300, 80, 15)
    val baratos = mutableListOf<Int>()
    val conIva = mutableListOf<Int>()

    for (precio in precios) {
        if (precio < 100) {
            baratos.add(precio)
        }
        conIva.add(precio * 116 / 100)
    }

    println(baratos)
    println(conIva)
}
```

```salida
[45, 80, 15]
[139, 52, 348, 92, 17]
```

Es tan común que Kotlin tiene atajos para hacerlo en una línea (`filter` y `map`). Los verás al final del módulo, cuando sepas qué es una *lambda*. Por ahora, el bucle te enseña exactamente qué pasa por dentro.

> [!resumen] En resumen
>
> `for (elemento in lista)` recorre todos los elementos sin riesgo de salirse de rango. `for ((i, elemento) in lista.withIndex())` da también la posición. `sum()`, `average()`, `maxOrNull()` y `minOrNull()` hacen las cuentas habituales. `sorted()` devuelve una lista nueva; `sort()` cambia la original. Para quedarte con algunos elementos, recórrela y añádelos a una lista mutable nueva.

> [!ejercicio] Practica
>
> 1. Con una lista de gastos del mes, calcula el total, el gasto más grande y cuántos superan los 500.
> 2. Imprime una lista numerada de tus cinco películas favoritas, de la 1 a la 5.
> 3. Con una lista de palabras, crea otra con solo las que tienen más de 4 letras.
> 4. Ordena una lista de nombres e imprímela de la Z a la A.
> 5. Pide cinco números a la persona, guárdalos en una lista y luego muéstralos ordenados junto con su promedio.

> [!nota] Esta lección en Swift
>
> [Recorrer y ordenar arrays](/cursos/swift/fundamentos/recorrer-listas.html): `enumerated()`, `max()` y `sorted()`.
