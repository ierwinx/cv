---
titulo: "Proyecto: la lista de tareas, ahora con tipos"
resumen: "Rehaces el proyecto de Fundamentos con todo el módulo: una `data class Tarea`, un `enum class Prioridad`, una clase `ListaDeTareas` que protege sus datos con una propiedad de respaldo y una excepción propia. El mismo programa, más claro y más difícil de romper."
minutos: 22
orden: 14
---

Al final de Fundamentos escribiste una lista de tareas en la terminal, y te dejé un punto débil a propósito: dos listas que iban a la par, `tareas` y `hechas`, que podían descuadrarse. Ahora tienes las herramientas para arreglarlo, y algo más. En este proyecto vas a **rehacer** aquel programa con tus propios tipos, y de paso añadirle prioridades.

No hay nada nuevo en esta lección. La novedad es ver cómo se combinan las piezas del módulo en un programa de verdad.

## Qué cambia

- Cada tarea es **una sola cosa**: una `data class Tarea` con su texto, su prioridad y su estado.
- Cada tarea tiene **prioridad** (🟢 baja, 🟡 media, 🔴 alta), con un `enum class`.
- La lista es una **clase propia**, `ListaDeTareas`, que guarda las tareas y es la **única** que puede cambiarlas.
- No se admiten tareas vacías ni **repetidas**.
- Al salir, muestra las pendientes **ordenadas por prioridad**.

## Planear: separar el modelo de la terminal

La gran idea de este proyecto es dividir el programa en dos partes que no se mezclan:

1. **El modelo**: los tipos que representan los datos y sus reglas (`Prioridad`, `Tarea`, `ListaDeTareas`, `ErrorDeLista`). No saben nada de la terminal: no imprimen ni leen nada.
2. **La terminal**: lo que habla con la persona (`pedir`, `mostrar` y el menú). No conoce las reglas: solo pide cosas al modelo y muestra lo que pasó.

¿Por qué? Porque el modelo se podrá reutilizar tal cual. Cuando llegues al módulo de Jetpack Compose, la terminal se sustituirá por pantallas con botones, pero `Tarea` y `ListaDeTareas` seguirán siendo los mismos. A esta separación se le llama separar **modelo** e **interfaz**, y la verás en todas las apps.

## Pieza a pieza

**La prioridad** es un `enum class` con una propiedad en su constructor, `emoji` (lección de enumeraciones). Para convertir lo que escribe la persona se usa la posición en `entries`: `Prioridad.entries.getOrNull(numero - 1)` da `BAJA` con 1, `ALTA` con 3, y `null` si el número no existe. Y como los enums se comparan por su orden de declaración, `sortedByDescending { it.prioridad }` pone primero las altas.

**La tarea** es una `data class` inmutable (lecciones de comparar e imprimir y de objetos y referencias), con `hecha = false` por defecto. Sobrescribe `toString()` para decidir cómo se imprime: `override` porque `toString` ya existía (viene de `Any`, la clase de la que heredan todas).

**El error** es una clase que **hereda** de `Exception` (lección de herencia): `class ErrorDeLista(mensaje: String) : Exception(mensaje)`. Pasa el mensaje al constructor de `Exception`, que lo guarda en `message`. Así el menú puede atrapar **solo** los errores de la lista con `catch (e: ErrorDeLista)`.

**La lista** es el corazón del modelo:

- `_tareas` es privada y mutable, y `tareas` es pública y de tipo `List<Tarea>` (lección de visibilidad, la propiedad de respaldo): desde fuera se puede leer y recorrer, pero no cambiar. Nadie puede hacer `lista.tareas.clear()` saltándose las reglas.
- `completadas` y `pendientesPorPrioridad` son propiedades calculadas (lección de propiedades): se calculan cada vez, así que nunca se desactualizan.
- `agregar`, `completar` y `borrar` comprueban las reglas y lanzan `ErrorDeLista` cuando algo no cuadra.
- `indice` es `private`: convierte el número que ve la persona (desde 1) en un índice de la lista (desde 0), y lo usan dos métodos. Es una herramienta interna; nadie de fuera necesita saber que existe.

Fíjate en `completar`: como `Tarea` es inmutable, no se cambia la tarea, se **sustituye** por una copia marcada como hecha: `_tareas[i] = _tareas[i].copy(hecha = true)`.

**La terminal** es casi la misma de Fundamentos. Ahora hay un solo `catch`, porque todos los errores esperados son `ErrorDeLista`, y su mensaje se lee con `e.message`.

## El programa completo

Crea un paquete `proyecto` en tu proyecto `Objetos` y, dentro, el archivo `Tareas.kt`:

```kotlin title="Tareas.kt"
// Modelo

enum class Prioridad(val emoji: String) {
    BAJA("🟢"), MEDIA("🟡"), ALTA("🔴")
}

data class Tarea(val texto: String, val prioridad: Prioridad, val hecha: Boolean = false) {
    override fun toString() = "${if (hecha) "✅" else "⬜"} ${prioridad.emoji} $texto"
}

class ErrorDeLista(mensaje: String) : Exception(mensaje)

class ListaDeTareas {
    private val _tareas = mutableListOf<Tarea>()
    val tareas: List<Tarea>
        get() = _tareas

    val completadas: Int
        get() = _tareas.count { it.hecha }

    val pendientesPorPrioridad: List<Tarea>
        get() = _tareas
            .filter { !it.hecha }
            .sortedByDescending { it.prioridad }

    fun agregar(texto: String, prioridad: Prioridad) {
        if (texto.isEmpty()) throw ErrorDeLista("La tarea no puede estar vacía.")
        if (_tareas.any { it.texto == texto }) throw ErrorDeLista("Esa tarea ya está en la lista.")
        _tareas.add(Tarea(texto, prioridad))
    }

    fun completar(numero: Int) {
        val i = indice(numero)
        _tareas[i] = _tareas[i].copy(hecha = true)
    }

    fun borrar(numero: Int): Tarea = _tareas.removeAt(indice(numero))

    private fun indice(numero: Int): Int {
        if (numero - 1 !in _tareas.indices) {
            throw ErrorDeLista("Ese número no corresponde a ninguna tarea.")
        }
        return numero - 1
    }
}

// Terminal

private fun pedir(pregunta: String): String {
    print(pregunta)
    return readlnOrNull()?.trim() ?: ""
}

private fun mostrar(lista: ListaDeTareas) {
    if (lista.tareas.isEmpty()) {
        println("No hay tareas. ¡A descansar!")
        return
    }
    for ((i, tarea) in lista.tareas.withIndex()) {
        println("${i + 1}. $tarea")
    }
}

fun main() {
    val lista = ListaDeTareas()

    println("📝 Mis tareas")

    while (true) {
        println()
        mostrar(lista)
        println()

        try {
            when (pedir("1) Añadir  2) Completar  3) Borrar  4) Salir: ")) {
                "1" -> {
                    val texto = pedir("Nueva tarea: ")
                    val numero = pedir("Prioridad (1 baja, 2 media, 3 alta): ").toIntOrNull() ?: 2
                    lista.agregar(texto, Prioridad.entries.getOrNull(numero - 1) ?: Prioridad.MEDIA)
                }
                "2" -> lista.completar(pedir("Número de la tarea: ").toIntOrNull() ?: 0)
                "3" -> {
                    val borrada = lista.borrar(pedir("Número de la tarea: ").toIntOrNull() ?: 0)
                    println("🗑️ Borrada: ${borrada.texto}")
                }
                "4", "" -> break
                else -> println("⚠️ Opción no válida.")
            }
        } catch (e: ErrorDeLista) {
            println("⚠️ ${e.message}")
        }
    }

    println("¡Hasta luego! Completaste ${lista.completadas} de ${lista.tareas.size}.")
    val pendientes = lista.pendientesPorPrioridad
    if (pendientes.isEmpty()) {
        println("No quedó nada pendiente. 🎉")
    } else {
        println("Pendientes por prioridad:")
        for (tarea in pendientes) {
            println("  $tarea")
        }
    }
}
```

<!-- entrada: 1\nComprar leche\n2\n1\nPagar la luz\n3\n1\nRegar las plantas\n1\n2\n1\n3\n7\n4 -->
```salida
📝 Mis tareas

No hay tareas. ¡A descansar!

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Comprar leche
Prioridad (1 baja, 2 media, 3 alta): 2

1. ⬜ 🟡 Comprar leche

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Pagar la luz
Prioridad (1 baja, 2 media, 3 alta): 3

1. ⬜ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz

1) Añadir  2) Completar  3) Borrar  4) Salir: 1
Nueva tarea: Regar las plantas
Prioridad (1 baja, 2 media, 3 alta): 1

1. ⬜ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz
3. ⬜ 🟢 Regar las plantas

1) Añadir  2) Completar  3) Borrar  4) Salir: 2
Número de la tarea: 1

1. ✅ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz
3. ⬜ 🟢 Regar las plantas

1) Añadir  2) Completar  3) Borrar  4) Salir: 3
Número de la tarea: 7
⚠️ Ese número no corresponde a ninguna tarea.

1. ✅ 🟡 Comprar leche
2. ⬜ 🔴 Pagar la luz
3. ⬜ 🟢 Regar las plantas

1) Añadir  2) Completar  3) Borrar  4) Salir: 4
¡Hasta luego! Completaste 1 de 3.
Pendientes por prioridad:
  ⬜ 🔴 Pagar la luz
  ⬜ 🟢 Regar las plantas
```

Ejecútalo con el triángulo verde junto a `main`. Si el panel **Run** no te deja escribir, revisa el aviso de la lección "Pedir datos al usuario". Pruébalo con mala intención: letras en el menú, una tarea repetida, prioridad 9, completar cuando no hay tareas, pulsar <kbd>Intro</kbd> sin escribir nada. No debería caerse nunca.

## Antes y después

| Fundamentos | Ahora |
| --- | --- |
| Dos listas a la par, `tareas` y `hechas` | Una lista de `Tarea`: imposible que se descuadren |
| Cualquier línea del programa podía cambiar las listas | Solo `ListaDeTareas` cambia las tareas (propiedad de respaldo) |
| Dos `catch` repetidos y los mensajes repartidos | Un `catch` y cada error lleva su mensaje |
| Las reglas mezcladas con `print` y `readln` | Modelo y terminal separados |

El programa no es más corto, pero es más **claro** (cada cosa tiene su sitio y su nombre) y mucho más difícil de romper al añadirle funciones.

## Repasa qué usaste

- **Data classes**: `Tarea` inmutable con valor por defecto, `copy` y `toString` sobrescrito.
- **Enums**: con propiedad en el constructor, `entries` y comparación por orden.
- **Propiedades calculadas**: `completadas`, `pendientesPorPrioridad`.
- **Herencia**: `ErrorDeLista` hereda de `Exception`.
- **Visibilidad**: la propiedad de respaldo `_tareas` y un método `private`.
- **Excepciones**: `throw`, `try`/`catch` de un tipo concreto.

> [!ejercicio] Retos
>
> 1. Añade la opción "5) Desmarcar" con un método `desmarcar(numero: Int)` en `ListaDeTareas`.
> 2. Añade a `Tarea` un método `fun alternada() = copy(hecha = !hecha)` y úsalo para que "Completar" marque y desmarque.
> 3. Haz que `ListaDeTareas` rechace tareas repetidas **sin importar mayúsculas**: "comprar leche" y "Comprar leche" son la misma. Pista: `equals(otro, ignoreCase = true)`.
> 4. Añade la opción "Cambiar prioridad", que pida el número de la tarea y la nueva prioridad. Pista: `copy(prioridad = …)`.
> 5. Escribe una prueba rápida al final de `main`: crea dos `Tarea` iguales y comprueba con `==` que lo son. ¿Por qué funciona sin escribir nada más?

> [!resumen] Fin del módulo
>
> Ya sabes crear tus propios tipos en Kotlin: clases y data classes para los datos, enums y sealed interfaces para las opciones, interfaces para describir capacidades, funciones de extensión para ampliarlos, herencia cuando encaja, visibilidad para protegerlos y genéricos para no repetirte. En el siguiente módulo aprenderás algo que toda app necesita: hacer varias cosas a la vez sin que la pantalla se congele, con **concurrencia** (corrutinas).

> [!nota] Esta lección en Swift
>
> [Proyecto: la lista de tareas, ahora con tipos](/cursos/swift/objetos/proyecto-tareas-con-tipos.html): el mismo programa en Swift, con la misma salida.
