---
titulo: "Conjuntos: Set"
resumen: "Guardar valores sin repetir con `setOf` y `mutableSetOf`: crearlos, añadir y comprobar elementos, quitar duplicados de una lista y combinar conjuntos con unión, intersección y diferencia."
minutos: 10
orden: 22
---

Una lista guarda valores en orden y admite repetidos: `listOf("Ana", "Luis", "Ana")` es perfectamente válida. Pero a veces lo que te importa es otra cosa: **qué valores hay**, sin repetir. Las etiquetas de una foto, los países que has visitado, los usuarios conectados. Para eso está el **conjunto**, `Set`.

## Crear un conjunto

```kotlin title="Conjuntos.kt"
fun main() {
    val visitados = setOf("México", "Japón", "México", "Perú")

    println(visitados)
    println(visitados.size)
    println("Japón" in visitados)
    println("Chile" in visitados)
}
```

```salida
[México, Japón, Perú]
3
true
false
```

`setOf` crea un `Set<String>` ("conjunto de textos"). Fíjate en que "México" aparece dos veces al crearlo y, aun así, `size` es 3: **un conjunto no guarda repetidos**.

> [!nota] ¿Y el orden?
>
> En teoría, un conjunto no tiene orden. En la práctica, los conjuntos que crea Kotlin con `setOf` y `mutableSetOf` **recuerdan el orden en que se añadieron** los elementos, como ves arriba. Es cómodo, pero no cuentes con posiciones: un `Set` no tiene `[0]` ni índices. (En Swift, en cambio, el orden de un `Set` es impredecible.)

A cambio de no tener posiciones, un conjunto responde a `in` muchísimo más rápido que una lista: no tiene que mirar uno por uno, va directo. Con unos pocos elementos no lo notarás; con un millón, sí.

## Añadir y quitar

Como con las listas, para cambiarlo necesitas la versión mutable:

```kotlin title="Etiquetas.kt"
fun main() {
    val etiquetas = mutableSetOf<String>()

    etiquetas.add("playa")
    etiquetas.add("verano")
    val nueva = etiquetas.add("playa")
    println(nueva)
    println(etiquetas.size)

    etiquetas.remove("verano")
    println(etiquetas)
}
```

```salida
false
2
[playa]
```

`add` devuelve `true` si el elemento era nuevo y `false` si ya estaba; en ningún caso da error. Un conjunto vacío se crea con `mutableSetOf<String>()`, diciendo el tipo.

## Quitar duplicados de una lista

Un uso muy práctico: convertir una lista en conjunto elimina los repetidos de golpe.

```kotlin title="SinDuplicados.kt"
fun main() {
    val respuestas = listOf("sí", "no", "sí", "sí", "quizá", "no")
    val distintas = respuestas.toSet()

    println("Hubo ${distintas.size} respuestas distintas.")
    println(distintas)
}
```

```salida
Hubo 3 respuestas distintas.
[sí, no, quizá]
```

(Si quieres el resultado como lista, `respuestas.distinct()` hace lo mismo y devuelve una `List`.)

## Combinar conjuntos

Los conjuntos tienen las operaciones de los diagramas de Venn que quizá viste en la escuela:

```kotlin title="Venn.kt"
fun main() {
    val ana = setOf("rock", "jazz", "pop")
    val luis = setOf("pop", "reggae", "rock")

    println(ana union luis)
    println(ana intersect luis)
    println(ana subtract luis)
}
```

```salida
[rock, jazz, pop, reggae]
[rock, pop]
[jazz]
```

| Operación | Da | Ejemplo |
| --- | --- | --- |
| `a union b` | Lo que está en `a`, en `b` o en los dos. | Toda la música que escuchan entre los dos. |
| `a intersect b` | Lo que está en los dos a la vez. | Lo que les gusta a ambos. |
| `a subtract b` | Lo que está en `a` pero no en `b`. | Lo que solo le gusta a Ana. |

Fíjate en que se escriben **sin punto ni paréntesis**, como si fueran palabras: `ana union luis`. Kotlin permite esa forma (se llama notación *infix*) en algunas funciones para que se lean como una frase. `ana.union(luis)` también funciona. Ya conocías otra: `downTo`.

## ¿List o Set?

| Necesitas… | Usa |
| --- | --- |
| Posiciones, o que haya repetidos. | `List` |
| Saber si algo está, sin repetidos. | `Set` |

> [!resumen] En resumen
>
> `setOf(…)` y `mutableSetOf(…)` crean conjuntos: valores sin repetir y sin posiciones. `add` añade (devuelve `false` si ya estaba), `remove` quita, `in` comprueba, y es muy rápido. `lista.toSet()` elimina duplicados. `union`, `intersect` y `subtract` combinan conjuntos.

> [!ejercicio] Practica
>
> 1. Crea el conjunto de letras distintas de la palabra "parangaricutirimícuaro" (`palabra.toSet()`). ¿Cuántas son?
> 2. Pide palabras a la persona hasta que escriba `fin` y dile cuántas palabras **distintas** escribió.
> 3. Con los ingredientes de dos recetas, imprime los que comparten y los que solo tiene la primera.

> [!nota] Esta lección en Swift
>
> [Conjuntos: Set](/cursos/swift/fundamentos/conjuntos.html): `Set` en Swift, donde el orden es impredecible.
