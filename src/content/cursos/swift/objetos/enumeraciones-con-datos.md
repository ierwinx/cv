---
titulo: "Enumeraciones con datos: valores asociados"
resumen: "Casos de un `enum` que llevan sus propios datos, cómo sacarlos con `switch` y `let`, condiciones extra con `where`, comprobar un solo caso con `if case` y por qué son ideales para modelar estados."
minutos: 13
orden: 8
---

Piensa en el estado de un pedido de comida a domicilio: se está preparando, va en camino, se entregó o se canceló. Es una lista cerrada, perfecta para un `enum`. Pero hay un detalle: cuando va **en camino**, quieres saber quién lo trae y cuántos minutos faltan; cuando se **canceló**, el motivo. Cada caso necesita **datos distintos**. En Swift, los casos de un `enum` pueden llevarlos: se llaman **valores asociados**.

## Casos que llevan datos

```swift title="pedido.swift"
enum EstadoDePedido {
    case preparando
    case enCamino(repartidor: String, minutos: Int)
    case entregado
    case cancelado(motivo: String)
}

let estado = EstadoDePedido.enCamino(repartidor: "Luis", minutos: 12)
print(estado)
```

```salida
enCamino(repartidor: "Luis", minutos: 12)
```

Entre paréntesis, tras el nombre del caso, van sus datos, con nombre y tipo, como los parámetros de una función. `preparando` y `entregado` no llevan nada; `enCamino` lleva dos datos y `cancelado`, uno. Al crear un valor de ese caso, los pasas como al llamar a una función.

## Sacar los datos con `switch`

Para usar los datos, `switch` los **extrae** en constantes con `let`:

```swift title="describir.swift"
enum EstadoDePedido {
    case preparando
    case enCamino(repartidor: String, minutos: Int)
    case entregado
    case cancelado(motivo: String)
}

func describir(_ estado: EstadoDePedido) -> String {
    switch estado {
    case .preparando:
        "👩‍🍳 Preparando tu pedido"
    case .enCamino(let repartidor, let minutos):
        "🛵 \(repartidor) llega en \(minutos) min"
    case .entregado:
        "✅ Entregado"
    case .cancelado(let motivo):
        "❌ Cancelado: \(motivo)"
    }
}

let historial: [EstadoDePedido] = [
    .preparando,
    .enCamino(repartidor: "Luis", minutos: 12),
    .entregado,
    .cancelado(motivo: "Restaurante cerrado"),
]

for estado in historial {
    print(describir(estado))
}
```

```salida
👩‍🍳 Preparando tu pedido
🛵 Luis llega en 12 min
✅ Entregado
❌ Cancelado: Restaurante cerrado
```

`case .enCamino(let repartidor, let minutos):` se lee "si es `enCamino`, guarda sus datos en `repartidor` y `minutos`". Esas constantes solo existen dentro de ese caso. Si un dato no te interesa, pon `_` en su lugar: `case .enCamino(_, let minutos):`.

Fíjate en lo que esto garantiza: **es imposible** leer el repartidor de un pedido que no va en camino, porque solo existe dentro de ese caso. Con un `struct` que tuviera `repartidor: String?` y `motivo: String?` sueltos, nada impediría tener un pedido "entregado" con motivo de cancelación.

## Condiciones extra: `where`

Un caso del `switch` puede llevar una condición adicional con `where`. Se prueba en orden, como siempre:

```swift title="where.swift"
enum EstadoDePedido {
    case preparando
    case enCamino(repartidor: String, minutos: Int)
    case entregado
    case cancelado(motivo: String)
}

func aviso(_ estado: EstadoDePedido) -> String {
    switch estado {
    case .enCamino(_, let minutos) where minutos <= 3:
        "¡Sal a la puerta, ya casi llega!"
    case .enCamino(let repartidor, _):
        "\(repartidor) está en camino."
    case .preparando, .entregado, .cancelado:
        "Sin avisos."
    }
}

print(aviso(.enCamino(repartidor: "Luis", minutos: 2)))
print(aviso(.enCamino(repartidor: "Ana", minutos: 20)))
print(aviso(.entregado))
```

```salida
¡Sal a la puerta, ya casi llega!
Ana está en camino.
Sin avisos.
```

## Un solo caso: `if case`

Si solo te interesa **un** caso, un `switch` completo es demasiado. `if case` comprueba un solo patrón:

```swift title="if-case.swift"
enum EstadoDePedido {
    case preparando
    case enCamino(repartidor: String, minutos: Int)
    case entregado
    case cancelado(motivo: String)
}

let estado = EstadoDePedido.cancelado(motivo: "Sin repartidores")

if case .cancelado(let motivo) = estado {
    print("Te devolvemos tu dinero. Motivo: \(motivo)")
}
```

```salida
Te devolvemos tu dinero. Motivo: Sin repartidores
```

La sintaxis es un poco rara (el patrón va a la izquierda del `=` y el valor a la derecha), pero se acostumbra uno rápido. También existe `guard case`.

## Para qué sirven: modelar estados

Esta herramienta es perfecta para describir **en qué situación está algo**, cuando cada situación tiene sus propios datos. El ejemplo más común en una app: cargar datos de internet.

```swift
enum Carga {
    case cargando
    case listo(productos: [String])
    case error(mensaje: String)
}
```

En SwiftUI, la pantalla hará un `switch` sobre este valor: una rueda girando, la lista o un mensaje de error. Y como el `switch` es exhaustivo, es imposible olvidar uno de los tres.

Ya conoces un `enum` así de la biblioteca de Swift, aunque no lo parecía: **`Optional`** es un `enum` con dos casos, `.none` (lo que escribes como `nil`) y `.some(valor)`.

> [!resumen] En resumen
>
> Los casos de un `enum` pueden llevar valores asociados: `case enCamino(repartidor: String, minutos: Int)`. Cada caso lleva solo sus datos. Se extraen con `switch` y `case .caso(let a, let b):` (`_` para ignorar uno), se añaden condiciones con `where` y se comprueba un solo caso con `if case .caso(let x) = valor`. Son ideales para modelar estados donde cada situación tiene datos distintos. `Optional` es uno de ellos.

> [!ejercicio] Practica
>
> 1. Crea un `enum Pago` con `efectivo`, `tarjeta(ultimosDigitos: String)` y `transferencia(banco: String, referencia: String)`, y una función que describa cada uno.
> 2. Crea un `enum Figura` con `circulo(radio: Double)`, `rectangulo(ancho: Double, alto: Double)` y `triangulo(base: Double, altura: Double)`, y una propiedad calculada `area`.
> 3. Con un array de `Figura`, suma solo las áreas de los círculos usando `if case` dentro de un `for`.
> 4. Escribe el `enum Carga` y una función `mostrar(_ carga: Carga)` que imprima algo distinto para cada caso; con `listo`, imprime cuántos productos hay.

> [!nota] Esta lección en Kotlin
>
> [Familias cerradas: sealed interface](/cursos/kotlin/objetos/enumeraciones-con-datos.html): en Kotlin esto se hace con `sealed interface`, `data class` y `data object`.
