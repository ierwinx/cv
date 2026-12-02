---
titulo: "Proyecto: lista de tareas en la terminal"
resumen: "Juntas todo el módulo en un programa de verdad: una lista de tareas con menú, que guarda, completa y borra tareas, valida lo que escribe la persona y maneja los errores."
minutos: 20
orden: 30
---

Has llegado al final de Fundamentos. Es momento de comprobar que todo encaja en un programa **completo**, de los que se usan: una lista de tareas en la terminal. No hay nada nuevo en esta lección; todo lo que vas a ver ya lo conoces. La novedad es ver cómo se combina.

## Qué va a hacer

- Mostrar las tareas numeradas, con ✅ las completadas y ⬜ las pendientes.
- Un menú para **añadir**, **completar**, **borrar** y **salir**.
- No caerse nunca, escriba lo que escriba la persona: números que no existen, letras, líneas vacías.
- Al salir, un resumen: cuántas tareas completaste.

Así se verá una sesión:

```salida
📝 Mis tareas

No hay tareas. ¡A descansar!

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Comprar leche

1. ⬜ Comprar leche

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Estudiar Kotlin

1. ⬜ Comprar leche
2. ⬜ Estudiar Kotlin

1) Añadir  2) Completar  3) Borrar  4) Salir: 2
Número de la tarea: 2

1. ⬜ Comprar leche
2. ✅ Estudiar Kotlin

1) Añadir  2) Completar  3) Borrar  4) Salir: 3
Número de la tarea: 7
⚠️ Ese número no corresponde a ninguna tarea.

1. ⬜ Comprar leche
2. ✅ Estudiar Kotlin

1) Añadir  2) Completar  3) Borrar  4) Salir: 4
¡Hasta luego! Completaste 1 de 2.
```

## Planear antes de escribir

Antes de teclear, decide **dónde vivirán los datos** y **qué piezas** necesitas. Es la costumbre más útil que puedes adquirir.

**Los datos.** Dos listas mutables que van a la par: `tareas` guarda los textos y `hechas` guarda si cada una está completada. La tarea de la posición 0 de `tareas` corresponde al `Boolean` de la posición 0 de `hechas`.

```kotlin
val tareas = mutableListOf<String>()
val hechas = mutableListOf<Boolean>()
```

**Las piezas**, cada una en una función que recibe lo que necesita:

| Función | Qué hace | Lección |
| --- | --- | --- |
| `pedir` | Escribe una pregunta y devuelve lo que teclee la persona. | Pedir datos |
| `mostrar` | Imprime la lista numerada con sus marcas. | Recorrer listas, salida temprana |
| `elegirTarea` | Pide un número y lo convierte en un índice válido, o lanza una excepción. | Errores |

Y `main`: un bucle con el menú. Como el archivo vive en tu proyecto `Fundamentos`, las funciones llevan `private` para no chocar con las de otros archivos (lo viste en la lección de funciones).

## Pieza a pieza

**`pedir`** junta en una función las dos líneas que repetirías en cada pregunta. Si no hay nada que leer, devuelve `""`, y el menú lo tratará como "salir": así el bucle nunca se queda atrapado.

```kotlin
private fun pedir(pregunta: String): String {
    print(pregunta)
    return readlnOrNull()?.trim() ?: ""
}
```

**`mostrar`** sale antes si la lista está vacía, y usa `withIndex()` para numerar. La marca se elige con un `if` como expresión:

```kotlin
private fun mostrar(tareas: List<String>, hechas: List<Boolean>) {
    if (tareas.isEmpty()) {
        println("No hay tareas. ¡A descansar!")
        return
    }
    for ((i, tarea) in tareas.withIndex()) {
        val marca = if (hechas[i]) "✅" else "⬜"
        println("${i + 1}. $marca $tarea")
    }
}
```

Fíjate en que recibe `List`, no `MutableList`: `mostrar` solo necesita **leer**. Una `MutableList` se puede pasar donde se pide una `List`, y así la función deja claro que no va a cambiar nada.

**`elegirTarea`** es la que protege al programa del índice fuera de rango. Las personas cuentan desde 1 y las listas desde 0: la función recibe "2" y devuelve `1`. Si no hay tareas o el número no vale, lanza una excepción con `check` o `require`:

```kotlin
private fun elegirTarea(total: Int): Int {
    check(total > 0) { "Todavía no hay tareas." }
    val numero = pedir("Número de la tarea: ").toIntOrNull()
    require(numero != null && numero in 1..total) { "Ese número no corresponde a ninguna tarea." }
    return numero - 1
}
```

Un detalle bonito: después del `require`, Kotlin **sabe** que `numero` no es `null` (si lo fuera, `require` habría lanzado la excepción), así que el *smart cast* te deja escribir `numero - 1` sin más.

**El menú** es un `while (true)` con un `when`. Dentro de un `when`, `break` sale del bucle, así que la opción de salir es simplemente `"4", "" -> break`.

## El programa completo

```kotlin title="Tareas.kt"
private fun pedir(pregunta: String): String {
    print(pregunta)
    return readlnOrNull()?.trim() ?: ""
}

private fun mostrar(tareas: List<String>, hechas: List<Boolean>) {
    if (tareas.isEmpty()) {
        println("No hay tareas. ¡A descansar!")
        return
    }
    for ((i, tarea) in tareas.withIndex()) {
        val marca = if (hechas[i]) "✅" else "⬜"
        println("${i + 1}. $marca $tarea")
    }
}

private fun elegirTarea(total: Int): Int {
    check(total > 0) { "Todavía no hay tareas." }
    val numero = pedir("Número de la tarea: ").toIntOrNull()
    require(numero != null && numero in 1..total) { "Ese número no corresponde a ninguna tarea." }
    return numero - 1
}

fun main() {
    val tareas = mutableListOf<String>()
    val hechas = mutableListOf<Boolean>()

    println("📝 Mis tareas")

    while (true) {
        println()
        mostrar(tareas, hechas)
        println()

        when (pedir("1) Añadir  2) Completar  3) Borrar  4) Salir: ")) {
            "1" -> {
                val texto = pedir("Nueva tarea: ")
                if (texto.isEmpty()) {
                    println("⚠️ La tarea no puede estar vacía.")
                } else {
                    tareas.add(texto)
                    hechas.add(false)
                }
            }
            "2" -> try {
                val i = elegirTarea(tareas.size)
                hechas[i] = true
            } catch (e: IllegalStateException) {
                println("⚠️ ${e.message}")
            } catch (e: IllegalArgumentException) {
                println("⚠️ ${e.message}")
            }
            "3" -> try {
                val i = elegirTarea(tareas.size)
                val borrada = tareas.removeAt(i)
                hechas.removeAt(i)
                println("🗑️ Borrada: $borrada")
            } catch (e: IllegalStateException) {
                println("⚠️ ${e.message}")
            } catch (e: IllegalArgumentException) {
                println("⚠️ ${e.message}")
            }
            "4", "" -> break
            else -> println("⚠️ Opción no válida.")
        }
    }

    val completadas = hechas.count { it }
    println("¡Hasta luego! Completaste $completadas de ${tareas.size}.")
}
```

<!-- entrada: 1\nComprar leche\n1\nEstudiar Kotlin\n2\n2\n3\n7\n4 -->
```salida
📝 Mis tareas

No hay tareas. ¡A descansar!

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Comprar leche

1. ⬜ Comprar leche

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Estudiar Kotlin

1. ⬜ Comprar leche
2. ⬜ Estudiar Kotlin

1) Añadir  2) Completar  3) Borrar  4) Salir: 2
Número de la tarea: 2

1. ⬜ Comprar leche
2. ✅ Estudiar Kotlin

1) Añadir  2) Completar  3) Borrar  4) Salir: 3
Número de la tarea: 7
⚠️ Ese número no corresponde a ninguna tarea.

1. ⬜ Comprar leche
2. ✅ Estudiar Kotlin

1) Añadir  2) Completar  3) Borrar  4) Salir: 4
¡Hasta luego! Completaste 1 de 2.
```

Crea `Tareas.kt` en `src/main/kotlin` de tu proyecto `Fundamentos` y ejecútalo. Si el panel **Run** no te deja escribir, revisa el aviso de la lección "Pedir datos al usuario". Pruébalo con mala intención: letras en el menú, números negativos, completar cuando no hay tareas, pulsar <kbd>Intro</kbd> sin escribir nada. No debería caerse nunca.

## Repasa qué usaste

- **Valores y tipos**: `val`, `var`, `String`, `Int`, `Boolean`.
- **Condiciones**: `if` como expresión, `when` con varios valores por rama.
- **`null`**: `readlnOrNull()?.trim() ?: ""`, `toIntOrNull()`, *smart cast*.
- **Bucles**: `while (true)` con `break`, `for` con `withIndex()`.
- **Colecciones**: listas mutables, `add`, `removeAt`, `count { }`.
- **Funciones y lambdas**: `private fun`, `{ it }`.
- **Excepciones**: `check`, `require`, `try`/`catch`.

## Un punto débil (a propósito)

Las dos listas que van a la par funcionan, pero son frágiles: si un día añades una tarea a `tareas` y olvidas añadir su `false` a `hechas`, todo se descuadra y `hechas[i]` acabará fuera de rango. Lo natural sería que cada tarea **fuera una sola cosa** con su texto y su estado juntos. Para eso necesitas crear tus propios tipos, con `data class`. Es justo lo primero que verás en el módulo de programación orientada a objetos, y volverás a este proyecto para mejorarlo.

Hay otra repetición que quizá te molestó: los dos `catch` de "Completar" y "Borrar" son idénticos. Con lo que sabes de lambdas, podrías escribir una función `intentar(accion: () -> Unit)` que haga el `try`/`catch` una sola vez. Es uno de los retos.

> [!ejercicio] Retos
>
> 1. Añade la opción "5) Desmarcar" para volver a poner una tarea como pendiente.
> 2. Añade la opción "Editar", que cambie el texto de una tarea.
> 3. No permitas tareas repetidas: si ya existe, avisa. Pista: `texto in tareas`.
> 4. En el resumen final, lista las tareas que quedaron pendientes: `tareas.indices.filter { !hechas[it] }`.
> 5. Escribe `private fun intentar(accion: () -> Unit)` con el `try`/`catch` dentro y úsala en las opciones 2 y 3: `"2" -> intentar { hechas[elegirTarea(tareas.size)] = true }`.

> [!resumen] Fin del módulo
>
> Ya sabes escribir programas completos en Kotlin: guardar datos, decidir, repetir, organizar en funciones, trabajar con colecciones y manejar lo que puede salir mal, todo sin que el programa se caiga. Es la base de todo lo que viene. En el siguiente módulo aprenderás a crear tus propios tipos con `class`, `data class` y `enum class`.

> [!nota] Esta lección en Swift
>
> [Proyecto: lista de tareas en la terminal](/cursos/swift/fundamentos/proyecto-lista-de-tareas.html): el mismo programa en Swift, con la misma salida.
