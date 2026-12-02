---
titulo: "Argumentos con nombre, valores por defecto y Pair"
resumen: "Que las llamadas se entiendan solas con argumentos con nombre, dar valores por defecto a los parámetros y devolver varios valores a la vez con `Pair` y la desestructuración."
minutos: 12
orden: 25
---

Ya sabes declarar funciones. Ahora vas a hacer que sean **cómodas de usar**: que la llamada se entienda sola, que no haya que escribir lo obvio y que puedan devolver más de un resultado.

## Argumentos con nombre

Al llamar a una función puedes escribir el **nombre del parámetro** delante de cada valor, con un `=`:

```kotlin title="ConNombre.kt"
fun mover(origen: String, destino: String) {
    println("Mudanza: $origen → $destino")
}

fun main() {
    mover("Monterrey", "Mérida")
    mover(origen = "Monterrey", destino = "Mérida")
    mover(destino = "Mérida", origen = "Monterrey")
}
```

```salida
Mudanza: Monterrey → Mérida
Mudanza: Monterrey → Mérida
Mudanza: Monterrey → Mérida
```

Las tres llamadas hacen lo mismo. Con nombres, la llamada **dice qué es cada valor**, y además puedes pasarlos en cualquier orden. Úsalo cuando el significado no sea evidente: `crearUsuario("ana", true, false)` no dice nada; `crearUsuario("ana", esAdmin = true, verificado = false)` lo dice todo.

> [!nota] ¿Y las etiquetas de Swift?
>
> En Swift el nombre forma parte obligatoria de la llamada (`mover(de: "Monterrey", a: "Mérida")`) y puede ser distinto del nombre interno. En Kotlin el nombre es **opcional** al llamar y siempre es el mismo que dentro. IntelliJ te muestra los nombres en gris junto a cada valor (*inlay hints*) aunque no los escribas.

## Valores por defecto

Un parámetro puede tener un **valor por defecto**. Si al llamar no lo pasas, se usa ese:

```kotlin title="PorDefecto.kt"
fun saludar(nombre: String, saludo: String = "Hola") {
    println("$saludo, $nombre.")
}

fun main() {
    saludar("Ana")
    saludar("Luis", "Buenos días")
    saludar(saludo = "Qué tal", nombre = "Sofía")
}
```

```salida
Hola, Ana.
Buenos días, Luis.
Qué tal, Sofía.
```

Es la forma de tener una función sencilla para el caso habitual y flexible para el resto. Los valores por defecto y los argumentos con nombre se combinan muy bien: puedes saltarte los parámetros que te dan igual y dar solo el que quieres cambiar, por su nombre. En Android lo verás a todas horas: las funciones de Jetpack Compose tienen decenas de parámetros, casi todos con valor por defecto.

## Devolver varios valores: `Pair`

Una función devuelve **un** valor. Pero ese valor puede ser un **`Pair`**: una pareja de valores. Ya lo conoces: es lo que crea `to` en los mapas.

```kotlin title="Pareja.kt"
fun horasYMinutos(totalMinutos: Int): Pair<Int, Int> {
    return Pair(totalMinutos / 60, totalMinutos % 60)
}

fun main() {
    val duracion = horasYMinutos(135)
    println("${duracion.first} h ${duracion.second} min")

    val (h, m) = horasYMinutos(90)
    println("$h h $m min")
}
```

```salida
2 h 15 min
1 h 30 min
```

- `: Pair<Int, Int>` dice que devuelve una pareja de enteros.
- Puedes guardar la pareja entera y leer cada parte con `.first` y `.second`.
- O **desestructurarla** directamente en dos valores: `val (h, m) = …`. Es lo mismo que hacías con `for ((indice, nombre) in lista.withIndex())` y con `for ((clave, valor) in mapa)`.

Para tres valores existe `Triple` (`.first`, `.second`, `.third`). Para más, o cuando quieras que cada parte tenga un nombre propio, usarás una `data class`, en el módulo de objetos. (Ahí está la diferencia con las tuplas de Swift, cuyas partes sí llevan nombre.)

> [!resumen] En resumen
>
> Al llamar, `f(nombre = valor)` deja claro qué es cada argumento y permite cualquier orden. `parametro: Tipo = valor` le da un valor por defecto, que se usa si no lo pasas. Una función puede devolver un `Pair<A, B>` (o un `Triple`) para entregar varios valores; se leen con `.first` y `.second` o se desestructuran con `val (x, y) = …`.

> [!ejercicio] Practica
>
> 1. Escribe `fun dividir(a: Int, b: Int): Pair<Int, Int>` que devuelva cociente y resto, e imprime el resultado de dividir 17 entre 5.
> 2. Escribe `fun repetir(texto: String, veces: Int = 2): String` y pruébala con y sin `veces`, y con `veces` por nombre.
> 3. Escribe una función que reciba una lista de notas y devuelva un `Pair` con la nota más alta y la más baja. ¿Qué devolverías si la lista está vacía? (Lo resolverás en la lección siguiente.)
> 4. Reescribe `precioConIva` para que el porcentaje sea un parámetro con valor por defecto 16, y llámala pasando el porcentaje por nombre.

> [!nota] Esta lección en Swift
>
> [Etiquetas, valores por defecto y tuplas](/cursos/swift/fundamentos/parametros-y-argumentos.html): la versión de Swift.
