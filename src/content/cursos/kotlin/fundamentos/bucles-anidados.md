---
titulo: "Bucles anidados"
resumen: "Un bucle dentro de otro: en qué orden se ejecutan, cómo dibujar figuras y tablas, salir de los dos a la vez con etiquetas y cuántas vueltas acaban dando."
minutos: 11
orden: 19
---

Dentro de un bucle puedes poner cualquier código… incluido otro bucle. Se llaman **bucles anidados**, y aparecen cada vez que trabajas con algo de dos dimensiones: filas y columnas, horas y minutos, cada jugador contra cada rival.

## En qué orden se ejecutan

```kotlin title="Orden.kt"
fun main() {
    for (fila in 1..2) {
        for (columna in 1..3) {
            println("Fila $fila, columna $columna")
        }
    }
}
```

```salida
Fila 1, columna 1
Fila 1, columna 2
Fila 1, columna 3
Fila 2, columna 1
Fila 2, columna 2
Fila 2, columna 3
```

La regla: **el bucle de dentro da todas sus vueltas por cada vuelta del de fuera**. Con `fila = 1`, el bucle interior recorre las columnas 1, 2 y 3. Solo entonces el exterior avanza a `fila = 2`, y el interior vuelve a empezar desde 1.

Es como un reloj: el minutero da una vuelta completa por cada paso de la aguja de las horas.

## Dibujar figuras

El bucle exterior decide **qué fila** estás pintando; el interior, **qué hay en esa fila**:

```kotlin title="Triangulo.kt"
fun main() {
    for (fila in 1..4) {
        var linea = ""
        repeat(fila) {
            linea += "⭐"
        }
        println(linea)
    }
}
```

```salida
⭐
⭐⭐
⭐⭐⭐
⭐⭐⭐⭐
```

Fíjate en que el bucle interior usa `fila` como límite: en la primera fila da una vuelta, en la segunda dos… Que el bucle de dentro dependa del de fuera es muy habitual. Y `linea` se crea de nuevo, vacía, al empezar cada fila.

## Una tabla de multiplicar completa

```kotlin title="Tablas.kt"
fun main() {
    for (a in 1..3) {
        println("Tabla del $a:")
        for (b in 1..3) {
            println("  $a × $b = ${a * b}")
        }
    }
}
```

```salida
Tabla del 1:
  1 × 1 = 1
  1 × 2 = 2
  1 × 3 = 3
Tabla del 2:
  2 × 1 = 2
  2 × 2 = 4
  2 × 3 = 6
Tabla del 3:
  3 × 1 = 3
  3 × 2 = 6
  3 × 3 = 9
```

El título de cada tabla va en el bucle exterior (una vez por tabla) y las operaciones en el interior (una vez por cada multiplicación).

## Salir de los dos bucles: etiquetas

`break` sale solo del bucle **en el que está**. En un bucle anidado, eso es el interior: el exterior sigue dando vueltas. Si quieres salir de los dos a la vez, ponle un nombre al exterior, una **etiqueta**, y dile a `break` de cuál salir:

```kotlin title="Etiqueta.kt"
fun main() {
    busqueda@ for (a in 2..9) {
        for (b in 2..9) {
            if (a * b == 24) {
                println("Encontrado: $a × $b = 24")
                break@busqueda
            }
        }
    }

    println("Fin de la búsqueda.")
}
```

```salida
Encontrado: 3 × 8 = 24
Fin de la búsqueda.
```

La etiqueta se escribe delante del bucle, seguida de una arroba (`busqueda@`), y luego `break@busqueda`, todo junto, sale de ese bucle, esté donde esté. Sin la etiqueta, después de encontrar `3 × 8` el bucle exterior seguiría con `a = 4` y encontraría también `4 × 6`, `6 × 4` y `8 × 3`.

`continue` también acepta etiquetas: `continue@busqueda` salta a la siguiente vuelta **del bucle exterior**.

> [!aviso] `break` no funciona dentro de `repeat`
>
> `repeat` parece un bucle, pero es una función que recibe un bloque, y dentro de ese bloque no se puede usar `break` ni `continue`. Si necesitas salir antes de tiempo, usa un `for`.

## Cuidado con cuántas vueltas dan

Las vueltas se **multiplican**. Dos bucles de 10 son 100 vueltas; dos de 1000 son un millón; tres de 1000, mil millones. Con números pequeños no lo notarás, pero es la razón más común de que un programa vaya lento sin motivo aparente.

```kotlin title="Vueltas.kt"
fun main() {
    var vueltas = 0

    repeat(100) {
        repeat(100) {
            vueltas++
        }
    }

    println("Vueltas: $vueltas")
}
```

```salida
Vueltas: 10000
```

Antes de anidar bucles grandes, pregúntate si de verdad hace falta comparar **todo con todo**.

> [!resumen] En resumen
>
> Un bucle dentro de otro da todas sus vueltas por cada vuelta del exterior. El exterior suele recorrer las filas y el interior lo que hay en cada fila; el interior puede usar el valor del exterior como límite. `break` y `continue` afectan solo al bucle en el que están; con una etiqueta (`nombre@ for …` y `break@nombre`) eliges de cuál. Las vueltas se multiplican: vigila los tamaños.

> [!ejercicio] Practica
>
> 1. Dibuja un rectángulo de 3 filas por 6 columnas de `🟦`.
> 2. Dibuja el triángulo de esta lección **al revés**: 4 estrellas arriba y 1 abajo.
> 3. Imprime las tablas del 1 al 10 completas (del 1 al 10 cada una).
> 4. Busca todos los pares de números del 1 al 20 cuya suma sea 21 y cuyo producto sea mayor que 100.
> 5. Busca el **primer** par de números del 1 al 50 cuyo producto sea 391 y sal de los dos bucles en cuanto lo encuentres.

> [!nota] Esta lección en Swift
>
> [Bucles anidados](/cursos/swift/fundamentos/bucles-anidados.html): las etiquetas en Swift se escriben `nombre:` y `break nombre`.
