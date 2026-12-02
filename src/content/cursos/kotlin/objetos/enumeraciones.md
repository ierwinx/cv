---
titulo: "Enumeraciones: enum class"
resumen: "Tipos con una lista cerrada de valores posibles: declarar una `enum class`, usarla con `when` sin `else`, darle propiedades en el constructor, recorrer todos sus valores con `entries` y convertir texto en un valor."
minutos: 13
orden: 7
---

Imagina que quieres dar una prioridad a cada tarea: baja, media o alta. Podrías guardarla como un `String`… pero entonces nada impide escribir `"Alta"`, `"ALTA"` o `"altísima"`, y el programa no sabría qué hacer con ellas. Cuando un dato solo puede tomar **unos pocos valores conocidos**, lo correcto es un tipo que solo admita esos valores. Eso es una **enumeración**.

## Declarar una `enum class`

```kotlin title="Prioridad.kt"
enum class Prioridad {
    BAJA, MEDIA, ALTA
}

fun main() {
    var urgencia = Prioridad.MEDIA
    println(urgencia)

    urgencia = Prioridad.ALTA
    println(urgencia)
}
```

```salida
MEDIA
ALTA
```

- `enum class Prioridad` crea un tipo nuevo.
- Entre llaves, separados por comas, sus valores posibles (las **constantes** de la enumeración). No hay más: una `Prioridad` es siempre `BAJA`, `MEDIA` o `ALTA`.
- Se usan con el nombre del tipo delante: `Prioridad.ALTA`.

Por convención, las constantes se escriben en **`MAYUSCULAS`**, como las `const val`. Al imprimirlas, sale su nombre tal cual.

## Con `when`, sin `else`

Aquí es donde las enumeraciones brillan. Un `when` que da un valor tiene que ser exhaustivo, y con una enumeración puedes cubrir todos sus valores uno por uno, **sin `else`**:

```kotlin title="When.kt"
enum class Prioridad { BAJA, MEDIA, ALTA }

fun emoji(prioridad: Prioridad): String = when (prioridad) {
    Prioridad.BAJA -> "🟢"
    Prioridad.MEDIA -> "🟡"
    Prioridad.ALTA -> "🔴"
}

fun main() {
    println(emoji(Prioridad.ALTA))
}
```

```salida
🔴
```

Y aquí está la ventaja escondida: si el día de mañana añades `URGENTE` a la enumeración, Kotlin marcará como error **todos los `when`** que no lo contemplan (`'when' expression must be exhaustive`). El compilador te lleva de la mano a cada sitio que hay que actualizar. Con un `else`, en cambio, el valor nuevo caería ahí en silencio. Por eso, con tus propias enumeraciones, evita el `else` siempre que puedas.

## Propiedades en el constructor

Una `enum class` es una clase: puede tener un constructor con propiedades, y **cada constante** da sus valores. Así, todo lo que tiene que ver con la prioridad vive dentro de la prioridad:

```kotlin title="ConPropiedades.kt"
enum class Prioridad(val emoji: String, val nombre: String) {
    BAJA("🟢", "baja"),
    MEDIA("🟡", "media"),
    ALTA("🔴", "alta");

    fun describir() = "$emoji $nombre"
}

fun main() {
    val p = Prioridad.BAJA
    println(p.describir())
    println(p.emoji)
}
```

```salida
🟢 baja
🟢
```

Fíjate en el **punto y coma** después de la última constante: es obligatorio cuando, después de la lista, la enumeración tiene métodos o propiedades. Es de los pocos sitios de Kotlin donde se usa.

## Lo que ya traen: `name`, `ordinal` y `entries`

Toda enumeración tiene, sin escribir nada:

```kotlin title="Entries.kt"
enum class Prioridad { BAJA, MEDIA, ALTA }

fun main() {
    for (prioridad in Prioridad.entries) {
        println("${prioridad.ordinal + 1}) ${prioridad.name}")
    }

    println(Prioridad.MEDIA < Prioridad.ALTA)
}
```

```salida
1) BAJA
2) MEDIA
3) ALTA
true
```

- **`entries`**: una lista con todas las constantes, en el orden en que las declaraste. Ideal para menús. (En código antiguo verás `values()`; desde Kotlin 1.9 se recomienda `entries`.)
- **`name`**: el nombre de la constante como texto.
- **`ordinal`**: su posición, empezando en 0.
- Se pueden **comparar** con `<` y `>` según su orden: `MEDIA < ALTA`. Por eso conviene declararlas en un orden con sentido.

## De texto a constante

Para convertir lo que escribe una persona (o lo que se lee de un archivo) en una constante, busca en `entries`:

```kotlin title="DeTexto.kt"
enum class Prioridad { BAJA, MEDIA, ALTA }

fun prioridadOrNull(texto: String): Prioridad? =
    Prioridad.entries.firstOrNull { it.name == texto.uppercase() }

fun main() {
    println(prioridadOrNull("alta"))
    println(prioridadOrNull("altísima"))
}
```

```salida
ALTA
null
```

Existe también `Prioridad.valueOf("ALTA")`, pero lanza una excepción si el texto no coincide exactamente; con `firstOrNull` decides tú qué hacer.

## En tus tipos

Una enumeración es un tipo como cualquier otro, así que puede ser una propiedad:

```kotlin title="Tarea.kt"
enum class Prioridad { BAJA, MEDIA, ALTA }

data class Tarea(val texto: String, val prioridad: Prioridad = Prioridad.MEDIA)

fun main() {
    val tareas = listOf(
        Tarea("Regar las plantas", Prioridad.BAJA),
        Tarea("Pagar la luz", Prioridad.ALTA),
        Tarea("Comprar leche"),
    )

    for (tarea in tareas.sortedByDescending { it.prioridad }) {
        println("${tarea.prioridad}: ${tarea.texto}")
    }
}
```

```salida
ALTA: Pagar la luz
MEDIA: Comprar leche
BAJA: Regar las plantas
```

Como las constantes se pueden comparar por su orden, `sortedByDescending { it.prioridad }` ordena de la más alta a la más baja sin más.

> [!resumen] En resumen
>
> Una `enum class` es un tipo con una lista cerrada de constantes (`BAJA, MEDIA, ALTA`). Un `when` que cubre todas no necesita `else`, y Kotlin avisa si añades una y falta tratarla. Puede tener un constructor con propiedades que cada constante rellena, y métodos (tras un `;`). Todas traen `name`, `ordinal`, `entries` y se comparan por su orden. Para pasar de texto a constante, busca en `entries` con `firstOrNull`.

> [!ejercicio] Practica
>
> 1. Crea una `enum class DiaDeLaSemana` y una propiedad calculada `esFinDeSemana`.
> 2. Crea una `enum class Moneda(val simbolo: String)` con `MXN`, `USD` y `EUR`. Pide a la persona una moneda y conviértela con `entries`.
> 3. Añade `URGENTE` a `Prioridad` en el ejemplo de `emoji` y lee el error del `when`.
> 4. Crea una `enum class Operacion` con `SUMA`, `RESTA`, `MULTIPLICACION` y `DIVISION`, y un método `aplicar(a: Double, b: Double): Double`.

> [!nota] Esta lección en Swift
>
> [Enumeraciones: enum](/cursos/swift/objetos/enumeraciones.html): `enum`, `rawValue` y `CaseIterable`.
