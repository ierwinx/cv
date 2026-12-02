---
titulo: "data class"
resumen: "Clases pensadas para guardar datos: con `data class`, Kotlin escribe por ti la comparación con `==`, el `hashCode` para usarlas en `Set` y `Map`, un `toString` legible, `copy` para copiar con cambios y la desestructuración."
minutos: 12
orden: 6
---

En la lección anterior viste dos cosas incómodas de las clases normales: `==` solo dice si son **el mismo objeto** (no si tienen los mismos datos), y al imprimirlas sale algo como `Tarea@5ca881b5`. Para los tipos cuyo trabajo es **guardar datos** (una tarea, un producto, una coordenada), Kotlin tiene una solución de una palabra: **`data class`**.

## Una palabra, muchas cosas

```kotlin title="DataClass.kt"
data class Producto(val nombre: String, val precio: Int)

fun main() {
    val a = Producto("Café", 45)
    val b = Producto("Café", 45)
    val c = Producto("Té", 30)

    println(a)
    println(a == b)
    println(a == c)
    println(a === b)
    println(listOf(a, c).contains(b))
}
```

```salida
Producto(nombre=Café, precio=45)
true
false
false
true
```

Con solo escribir `data` delante de `class`, Kotlin genera automáticamente:

- **`toString()`**: el texto legible que usa `println` y la interpolación: `Producto(nombre=Café, precio=45)`.
- **`equals()`**: lo que usa `==`. Ahora dos productos son iguales si **todas sus propiedades** lo son. `===` sigue diciendo si son el mismo objeto (y no lo son).
- **`hashCode()`**: una especie de "huella" de cada objeto, que necesitan los `Set` y los `Map` para funcionar rápido y bien.
- **`copy()`** y la **desestructuración**, que verás ahora.

`contains` funciona porque usa `==` por dentro.

Una `data class` necesita al menos una propiedad en el constructor, y solo las propiedades del **constructor** cuentan para todo esto; las que declares en el cuerpo de la clase no participan en `==` ni en `toString`.

## En `Set` y como clave de `Map`

```kotlin title="EnSetYMap.kt"
data class Producto(val nombre: String, val precio: Int)

fun main() {
    val cafe = Producto("Café", 45)
    val te = Producto("Té", 30)

    val pedido = listOf(cafe, te, Producto("Café", 45), cafe)
    println(pedido.toSet().size)

    val cantidades = mutableMapOf<Producto, Int>()
    for (producto in pedido) {
        cantidades[producto] = (cantidades[producto] ?: 0) + 1
    }
    println(cantidades[cafe])
}
```

```salida
2
3
```

El tercer elemento del pedido es **otro objeto** con los mismos datos que `cafe`, y aun así el `Set` lo reconoce como repetido y el mapa lo cuenta junto a los demás cafés. Con una clase normal, cada objeto contaría por separado.

> [!aviso] Claves que cambian
>
> Si una `data class` tiene propiedades `var` y cambias una **después** de meter el objeto en un `Set` o usarlo como clave, su huella cambia y el `Set` o el `Map` ya no lo encuentran. Otra buena razón para que las propiedades de tus `data class` sean `val`.

## `copy`: copiar con un cambio

En la lección anterior escribiste a mano un método `completada()` que creaba una tarea nueva. Con una `data class`, ya lo tienes para cualquier propiedad:

```kotlin title="Copy.kt"
data class Producto(val nombre: String, val precio: Int)

fun main() {
    val cafe = Producto("Café", 45)
    val cafeCaro = cafe.copy(precio = 52)

    println(cafe)
    println(cafeCaro)
}
```

```salida
Producto(nombre=Café, precio=45)
Producto(nombre=Café, precio=52)
```

`copy` crea un objeto **nuevo** con los mismos datos, salvo los que le pasas por nombre. El original no cambia. Es la forma idiomática de "modificar" datos inmutables en Kotlin, y la que usarás a todas horas con el estado en Jetpack Compose.

## Desestructurar

Igual que con `Pair`, puedes sacar las propiedades de una `data class` en varias variables a la vez, en el orden del constructor:

```kotlin title="Desestructurar.kt"
data class Producto(val nombre: String, val precio: Int)

fun main() {
    val (nombre, precio) = Producto("Té", 30)
    println("$nombre cuesta $precio")

    val menu = listOf(Producto("Café", 45), Producto("Pan", 25))
    for ((n, p) in menu) {
        println("$n: $p")
    }
}
```

```salida
Té cuesta 30
Café: 45
Pan: 25
```

De hecho, `Pair` es una `data class` de la biblioteca de Kotlin. Ahora ya sabes de dónde salían su `toString`, su `==` y su desestructuración.

## ¿`class` o `data class`?

| Usa `data class` cuando… | Usa `class` cuando… |
| --- | --- |
| El tipo **es sus datos**: una tarea, un producto, una coordenada, una respuesta de una API. | El tipo tiene **identidad y comportamiento**: una cuenta, una partida en curso, una conexión. |
| Dos objetos con los mismos datos deben considerarse iguales. | Dos objetos con los mismos datos siguen siendo cosas distintas (dos cuentas con 500 de saldo no son la misma cuenta). |

> [!resumen] En resumen
>
> `data class` genera `toString`, `equals` (para `==`), `hashCode` (para `Set` y `Map`), `copy` y la desestructuración a partir de las propiedades del constructor. Dos objetos con los mismos datos pasan a ser iguales con `==`. `copy(propiedad = valor)` crea un objeto nuevo con un cambio. Usa `data class` para los tipos que son datos, con propiedades `val`.

> [!ejercicio] Practica
>
> 1. Convierte `Tarea` en `data class` y usa `toSet()` para eliminar tareas repetidas de una lista.
> 2. Con `copy`, escribe `fun completar(tarea: Tarea): Tarea` en una sola línea.
> 3. Crea una `data class Coordenada(val x: Int, val y: Int)` y un mapa `Map<Coordenada, String>` que guarde qué hay en algunas casillas de un tablero.
> 4. Quita `data` de `Producto` en el ejemplo del mapa. ¿Cuánto vale ahora `cantidades[cafe]`? ¿Por qué?

> [!nota] Esta lección en Swift
>
> [Comparar, usar en Set e imprimir](/cursos/swift/objetos/comparar-e-imprimir.html): `Equatable`, `Hashable` y `CustomStringConvertible` en Swift.
