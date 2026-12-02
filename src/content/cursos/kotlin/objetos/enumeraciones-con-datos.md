---
titulo: "Familias cerradas: sealed interface"
resumen: "Cuando cada opción de una lista cerrada necesita sus propios datos: `sealed interface` con `data class` y `data object`, `when` exhaustivo con `is` y *smart cast*, y por qué son ideales para modelar estados."
minutos: 14
orden: 8
---

Piensa en el estado de un pedido de comida a domicilio: se está preparando, va en camino, se entregó o se canceló. Es una lista cerrada, y parece trabajo para una `enum class`. Pero hay un detalle: cuando va **en camino**, quieres saber quién lo trae y cuántos minutos faltan; cuando se **canceló**, el motivo. Cada opción necesita **datos distintos**, y en una `enum class` todas las constantes tienen las mismas propiedades. Para esto, Kotlin tiene las **familias cerradas**: `sealed interface`.

## Declarar la familia

```kotlin title="Pedido.kt"
sealed interface EstadoDePedido {
    data object Preparando : EstadoDePedido
    data class EnCamino(val repartidor: String, val minutos: Int) : EstadoDePedido
    data object Entregado : EstadoDePedido
    data class Cancelado(val motivo: String) : EstadoDePedido
}

fun main() {
    val estado = EstadoDePedido.EnCamino("Luis", 12)
    println(estado)
    println(EstadoDePedido.Entregado)
}
```

```salida
EnCamino(repartidor=Luis, minutos=12)
Entregado
```

Hay varias piezas nuevas, así que vamos despacio:

- **`sealed interface EstadoDePedido`** declara el tipo general, "un estado de pedido". `sealed` (sellada) significa que la familia está **cerrada**: sus miembros son exactamente los que declares aquí dentro, y nadie puede añadir otros desde fuera. Una *interfaz* es un tipo que describe algo en común; las verás a fondo en la próxima lección.
- Cada opción es un tipo propio que **pertenece** a la familia: eso significa el `: EstadoDePedido` al final de cada línea.
- Las opciones **con datos** son `data class`, como las que ya conoces: `EnCamino` lleva repartidor y minutos; `Cancelado`, un motivo.
- Las opciones **sin datos** son **`data object`**. Un `object` es un tipo del que existe **un único objeto**, creado por Kotlin: no hace falta (ni se puede) crear más, porque todos los pedidos entregados están igual de entregados. Se usa por su nombre, sin paréntesis: `EstadoDePedido.Entregado`. El `data` le da un `toString` legible, como a las `data class`.

## Usarla con `when`

```kotlin title="Describir.kt"
sealed interface EstadoDePedido {
    data object Preparando : EstadoDePedido
    data class EnCamino(val repartidor: String, val minutos: Int) : EstadoDePedido
    data object Entregado : EstadoDePedido
    data class Cancelado(val motivo: String) : EstadoDePedido
}

fun describir(estado: EstadoDePedido): String = when (estado) {
    EstadoDePedido.Preparando -> "👩‍🍳 Preparando tu pedido"
    is EstadoDePedido.EnCamino -> "🛵 ${estado.repartidor} llega en ${estado.minutos} min"
    EstadoDePedido.Entregado -> "✅ Entregado"
    is EstadoDePedido.Cancelado -> "❌ Cancelado: ${estado.motivo}"
}

fun main() {
    val historial = listOf(
        EstadoDePedido.Preparando,
        EstadoDePedido.EnCamino("Luis", 12),
        EstadoDePedido.Entregado,
        EstadoDePedido.Cancelado("Restaurante cerrado"),
    )

    for (estado in historial) {
        println(describir(estado))
    }
}
```

```salida
👩‍🍳 Preparando tu pedido
🛵 Luis llega en 12 min
✅ Entregado
❌ Cancelado: Restaurante cerrado
```

- Los `data object` se comparan directamente: `EstadoDePedido.Preparando ->`.
- Las `data class` se comprueban con **`is`**: "si `estado` **es** un `EnCamino`…". Y dentro de esa rama, el *smart cast* hace su magia: Kotlin ya sabe que `estado` es un `EnCamino`, así que puedes leer `estado.repartidor` y `estado.minutos`. En otra rama, esas propiedades ni existen.

Fíjate en lo que esto garantiza: **es imposible** leer el repartidor de un pedido que no va en camino. Con una sola clase que tuviera `repartidor: String?` y `motivo: String?` sueltos, nada impediría tener un pedido "entregado" con motivo de cancelación.

## Exhaustivo, como con las enumeraciones

Como la familia está sellada, Kotlin conoce todos sus miembros, y el `when` **no necesita `else`**. Si falta alguno, no compila, y el mensaje te dice cuál:

```kotlin title="Incompleto.kt" falla
sealed interface EstadoDePedido {
    data object Preparando : EstadoDePedido
    data class Cancelado(val motivo: String) : EstadoDePedido
}

fun describir(estado: EstadoDePedido): String = when (estado) {
    EstadoDePedido.Preparando -> "Preparando"
}
```

```salida
Incompleto.kt:6:49: error: 'when' expression must be exhaustive. Add the 'is Cancelado' branch or an 'else' branch.
```

Si mañana añades un estado `Devuelto`, el compilador te llevará a cada `when` que hay que actualizar. Por eso, aquí también, evita el `else`.

## Comprobar una sola opción

Si solo te interesa **una** opción, basta un `if` con `is`, y el *smart cast* funciona igual:

```kotlin title="UnaSola.kt"
sealed interface EstadoDePedido {
    data object Preparando : EstadoDePedido
    data class Cancelado(val motivo: String) : EstadoDePedido
}

fun main() {
    val estado: EstadoDePedido = EstadoDePedido.Cancelado("Sin repartidores")

    if (estado is EstadoDePedido.Cancelado) {
        println("Te devolvemos tu dinero. Motivo: ${estado.motivo}")
    }
}
```

```salida
Te devolvemos tu dinero. Motivo: Sin repartidores
```

(El tipo `: EstadoDePedido` en la declaración hace falta aquí: sin él, Kotlin deduciría que `estado` es directamente un `Cancelado` y el `if` no tendría sentido.)

## Para qué sirven: modelar estados

Esta herramienta es perfecta para describir **en qué situación está algo**, cuando cada situación tiene sus propios datos. El ejemplo más común en una app Android: cargar datos de internet.

```kotlin
sealed interface Carga {
    data object Cargando : Carga
    data class Listo(val productos: List<String>) : Carga
    data class Error(val mensaje: String) : Carga
}
```

En Jetpack Compose, la pantalla hará un `when` sobre este valor: una rueda girando, la lista o un mensaje de error. Y como el `when` es exhaustivo, es imposible olvidar uno de los tres. Lo verás en todos los proyectos Android modernos.

> [!nota] ¿Y `sealed class`?
>
> En código y tutoriales verás también `sealed class`, que funciona casi igual. Hoy se prefiere `sealed interface` cuando los miembros no comparten propiedades ni código, que es el caso más habitual.

> [!resumen] En resumen
>
> Una `sealed interface` declara una familia cerrada de tipos. Sus miembros se declaran dentro: `data class` para las opciones con datos y `data object` (un único objeto) para las que no llevan. En un `when`, los `data object` se comparan directamente y las `data class` se comprueban con `is`, que hace *smart cast* para leer sus datos. El `when` es exhaustivo sin `else`. Son ideales para modelar estados donde cada situación tiene datos distintos.

> [!ejercicio] Practica
>
> 1. Crea una `sealed interface Pago` con `Efectivo`, `Tarjeta(ultimosDigitos)` y `Transferencia(banco, referencia)`, y una función que describa cada uno.
> 2. Crea una `sealed interface Figura` con `Circulo(radio)`, `Rectangulo(ancho, alto)` y `Triangulo(base, altura)`, y una función `area(figura: Figura): Double`.
> 3. Con una lista de `Figura`, suma solo las áreas de los círculos (pista: `filterIsInstance<Figura.Circulo>()`).
> 4. Escribe la `sealed interface Carga` y una función `mostrar(carga: Carga)` que imprima algo distinto para cada caso; con `Listo`, imprime cuántos productos hay.

> [!nota] Esta lección en Swift
>
> [Enumeraciones con datos: valores asociados](/cursos/swift/objetos/enumeraciones-con-datos.html): en Swift, los casos de un `enum` pueden llevar sus propios datos.
