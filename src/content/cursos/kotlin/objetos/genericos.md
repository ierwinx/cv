---
titulo: "Genéricos"
resumen: "Escribir funciones y clases que funcionan con cualquier tipo usando `<T>`, exigir capacidades con restricciones como `<T : Comparable<T>>` y crear una pila genérica."
minutos: 12
orden: 13
---

Llevas todo el curso usando genéricos sin saberlo. Una lista de enteros es una `List<Int>`; una de textos, una `List<String>`; una de tareas, una `List<Tarea>`. No hay tres tipos de lista escritos por separado: hay **una** `List` que funciona con **cualquier** tipo de elemento. Lo mismo `Map<String, Int>`, `Set<Producto>` o `Pair<Int, Int>`. En esta lección vas a escribir tus propias funciones y clases genéricas.

## El problema

Imagina que quieres una función que cree una lista repitiendo un valor:

```kotlin
fun repetirEntero(valor: Int, veces: Int): List<Int> { … }
fun repetirTexto(valor: String, veces: Int): List<String> { … }
```

El código de las dos sería **idéntico**; solo cambia el tipo. Y mañana querrías una para `Double`, otra para `Tarea`…

## Funciones genéricas

```kotlin title="Generica.kt"
fun <T> repetir(valor: T, veces: Int): List<T> {
    val resultado = mutableListOf<T>()
    repeat(veces) {
        resultado.add(valor)
    }
    return resultado
}

fun main() {
    println(repetir(7, 3))
    println(repetir("hola", 2))
    println(repetir(true, 4))
}
```

```salida
[7, 7, 7]
[hola, hola]
[true, true, true, true]
```

- `<T>` **antes** del nombre de la función declara un **parámetro de tipo**: un hueco que se llenará con un tipo concreto en cada llamada. `T` es el nombre convencional (de *type*), pero puede ser cualquiera.
- Dentro, `T` se usa como cualquier tipo: el parámetro es un `T` y el resultado, una `List<T>`.
- Al llamarla, Kotlin **deduce** qué es `T` por el argumento: con `7`, `T` es `Int` y devuelve `List<Int>`; con `"hola"`, `String`.

Lo importante: sigue habiendo comprobación de tipos. `repetir(7, 3)` devuelve una `List<Int>` de verdad, no una "lista de cualquier cosa". (Por cierto: la biblioteca ya trae esto hecho, `List(3) { 7 }`.)

## Restricciones: exigir capacidades

Ahora una función que devuelva el mayor de dos valores. Sin más, no compila: `T` puede ser **cualquier** tipo, y no todos se pueden comparar con `>` (¿qué tarea es "mayor" que otra?). Kotlin responde con un error largo que empieza con *"unresolved reference. None of the following candidates is applicable…"*: no encuentra ningún `>` que sirva para un `T` cualquiera.

Hay que **restringir** `T` a los tipos que tienen esa capacidad, con una interfaz:

```kotlin title="Restriccion.kt"
fun <T : Comparable<T>> mayor(a: T, b: T): T =
    if (a > b) a else b

fun main() {
    println(mayor(3, 9))
    println(mayor("pera", "manzana"))
    println(mayor(2.5, 1.5))
}
```

```salida
9
pera
2.5
```

`<T : Comparable<T>>` se lee "`T` puede ser cualquier tipo, **siempre que** se pueda comparar con otro `T`". `Comparable` es una interfaz genérica: `Comparable<T>` significa "comparable con `T`". Así se juntan las dos ideas: las interfaces dicen qué capacidad hace falta, y los genéricos permiten aprovecharla con cualquier tipo que la tenga.

## Clases genéricas

Las clases también pueden ser genéricas. Un ejemplo clásico es la **pila**: una colección donde solo se añade y se quita por arriba, como una pila de platos. Es lo que usa cualquier botón "Deshacer": el último cambio que hiciste es el primero que se deshace.

```kotlin title="Pila.kt"
class Pila<T> {
    private val elementos = mutableListOf<T>()

    val cima: T?
        get() = elementos.lastOrNull()

    val estaVacia: Boolean
        get() = elementos.isEmpty()

    fun apilar(elemento: T) {
        elementos.add(elemento)
    }

    fun desapilar(): T? = elementos.removeLastOrNull()
}

fun main() {
    val cambios = Pila<String>()
    cambios.apilar("Escribir título")
    cambios.apilar("Poner en negrita")
    cambios.apilar("Borrar párrafo")

    println(cambios.desapilar() ?: "nada")
    println(cambios.cima ?: "nada")

    val numeros = Pila<Int>()
    numeros.apilar(42)
    println(numeros.estaVacia)
}
```

```salida
Borrar párrafo
Poner en negrita
false
```

- `class Pila<T>` declara una clase con un parámetro de tipo, esta vez **detrás** del nombre.
- Al crear una pila dices de qué: `Pila<String>()`, `Pila<Int>()`. Cada una solo admite su tipo: `cambios.apilar(42)` no compilaría.
- `removeLastOrNull()` quita y devuelve el último elemento, o `null` si está vacía. Es una función de Kotlin y funciona en todas las versiones de Android (a diferencia de `removeLast()`, como viste en la lección de listas).
- Todo lo que has aprendido en el módulo sigue valiendo: propiedades privadas, calculadas, métodos.

> [!nota] Diferencia con Swift
>
> En Swift se escribe igual (`func repetir<T>(…)`, `struct Pila<Elemento>`), con el `<T>` siempre detrás del nombre, y las restricciones con protocolos: `<T: Comparable>`. Swift tiene además `some Protocolo`, muy usado en SwiftUI (`some View`), que no tiene equivalente directo en Kotlin.

> [!resumen] En resumen
>
> Un genérico es código que funciona con cualquier tipo. `fun <T> f(…)` declara un parámetro de tipo `T` que Kotlin deduce en cada llamada; `class Tipo<T>` crea una clase genérica que se usa como `Tipo<Int>()`. `<T : Interfaz>` restringe `T` a los tipos con esa capacidad, como `<T : Comparable<T>>`. `List`, `Map`, `Set` y `Pair` son genéricos.

> [!ejercicio] Practica
>
> 1. Escribe `fun <T> primeroYUltimo(lista: List<T>): Pair<T, T>?` que devuelva `null` si la lista está vacía.
> 2. Escribe `fun <T> contar(valor: T, lista: List<T>): Int`.
> 3. Añade a `Pila` una propiedad `cantidad` y un método `vaciar()`.
> 4. Crea una `class Caja<T>(val contenido: T)` con un método `fun <R> transformar(f: (T) -> R): Caja<R>`. Pruébalo convirtiendo una `Caja<Int>` en una `Caja<String>`.

> [!nota] Esta lección en Swift
>
> [Genéricos](/cursos/swift/objetos/genericos.html): `<T>`, restricciones con protocolos, una pila genérica y `some`.
