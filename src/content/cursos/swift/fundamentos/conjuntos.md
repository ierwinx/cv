---
titulo: "Conjuntos: Set"
resumen: "Guardar valores sin repetir con `Set`: crearlo, añadir y comprobar elementos, quitar duplicados de un array y combinar conjuntos con unión, intersección y diferencia."
minutos: 10
orden: 22
---

Un array guarda valores en orden y admite repetidos: `["Ana", "Luis", "Ana"]` es perfectamente válido. Pero a veces lo que te importa es otra cosa: **qué valores hay**, sin repetir y sin importar el orden. Las etiquetas de una foto, los países que has visitado, los usuarios conectados. Para eso está el **conjunto**, `Set`.

## Crear un conjunto

```swift title="conjuntos.swift"
var visitados: Set<String> = ["México", "Japón", "México", "Perú"]

print(visitados.count)
print(visitados.contains("Japón"))
print(visitados.contains("Chile"))
```

```salida
3
true
false
```

Se escribe con corchetes, como un array, pero hay que decir el tipo `Set<String>` ("conjunto de textos"); si no, Swift crearía un array. Fíjate en que "México" aparece dos veces al crearlo y, aun así, `count` es 3: **un conjunto no guarda repetidos**.

## Sin orden

Un `Set` **no guarda el orden** de sus elementos. Si lo imprimes, puede salir en cualquier orden, y puede cambiar de una ejecución a otra. Cuando necesites mostrarlo, ordénalo:

```swift title="sin-orden.swift"
let visitados: Set<String> = ["México", "Japón", "Perú"]

print(visitados.sorted())
```

```salida
["Japón", "México", "Perú"]
```

`sorted()` devuelve un **array** ordenado. A cambio de no tener orden, un conjunto responde a `contains` muchísimo más rápido que un array: no tiene que mirar uno por uno, va directo. Con unos pocos elementos no lo notarás; con un millón, sí.

## Añadir y quitar

```swift title="etiquetas.swift"
var etiquetas: Set<String> = []

etiquetas.insert("playa")
etiquetas.insert("verano")
etiquetas.insert("playa")
print(etiquetas.count)

etiquetas.remove("verano")
print(etiquetas.sorted())
```

```salida
2
["playa"]
```

Insertar algo que ya está no hace nada (ni da error). Un conjunto vacío se crea con `[]` y el tipo escrito.

## Quitar duplicados de un array

Un uso muy práctico: convertir un array en conjunto elimina los repetidos de golpe.

```swift title="sin-duplicados.swift"
let respuestas = ["sí", "no", "sí", "sí", "quizá", "no"]
let distintas = Set(respuestas)

print("Hubo \(distintas.count) respuestas distintas.")
print(distintas.sorted())
```

```salida
Hubo 3 respuestas distintas.
["no", "quizá", "sí"]
```

## Combinar conjuntos

Los conjuntos tienen las operaciones de los diagramas de Venn que quizá viste en la escuela:

```swift title="venn.swift"
let ana: Set<String> = ["rock", "jazz", "pop"]
let luis: Set<String> = ["pop", "reggae", "rock"]

print(ana.union(luis).sorted())
print(ana.intersection(luis).sorted())
print(ana.subtracting(luis).sorted())
```

```salida
["jazz", "pop", "reggae", "rock"]
["pop", "rock"]
["jazz"]
```

| Operación | Da | Ejemplo |
| --- | --- | --- |
| `a.union(b)` | Lo que está en `a`, en `b` o en los dos. | Toda la música que escuchan entre los dos. |
| `a.intersection(b)` | Lo que está en los dos a la vez. | Lo que les gusta a ambos. |
| `a.subtracting(b)` | Lo que está en `a` pero no en `b`. | Lo que solo le gusta a Ana. |

## ¿Array o Set?

| Necesitas… | Usa |
| --- | --- |
| Orden, posiciones, o que haya repetidos. | Array |
| Saber si algo está, sin repetidos, y el orden te da igual. | Set |

> [!resumen] En resumen
>
> Un `Set<Tipo>` guarda valores sin repetir y sin orden. `insert` añade (si ya estaba, no pasa nada), `remove` quita, `contains` comprueba, y es muy rápido. Para mostrarlo en orden, usa `sorted()`. `Set(array)` elimina duplicados. `union`, `intersection` y `subtracting` combinan conjuntos.

> [!ejercicio] Practica
>
> 1. Crea el conjunto de letras distintas de la palabra "parangaricutirimícuaro". ¿Cuántas son?
> 2. Pide palabras a la persona hasta que escriba `fin` y dile cuántas palabras **distintas** escribió.
> 3. Con los ingredientes de dos recetas, imprime los que comparten y los que solo tiene la primera.

> [!nota] Esta lección en Kotlin
>
> [Conjuntos: Set](/cursos/kotlin/fundamentos/conjuntos.html): `setOf` y `mutableSetOf`, que en Kotlin sí recuerdan el orden.
