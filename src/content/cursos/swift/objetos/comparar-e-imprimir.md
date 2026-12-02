---
titulo: "Comparar, usar en Set e imprimir: Equatable y Hashable"
resumen: "Hacer que tus tipos se puedan comparar con `==` adoptando `Equatable`, guardarlos en un `Set` o usarlos como clave de diccionario con `Hashable`, y elegir cómo se imprimen con `CustomStringConvertible`."
minutos: 12
orden: 6
---

Tus tipos ya guardan datos y saben hacer cosas. Pero todavía no pueden hacer algo que `Int` o `String` hacen sin pensar: **compararse**. Prueba a preguntar si dos productos son iguales:

```swift title="sin-equatable.swift" falla
struct Producto {
    let nombre: String
    let precio: Int
}

let a = Producto(nombre: "Café", precio: 45)
let b = Producto(nombre: "Café", precio: 45)
print(a == b)
```

```salida
sin-equatable.swift:8:9: error: binary operator '==' cannot be applied to two 'Producto' operands
```

Swift no da por hecho qué significa que dos productos sean iguales. Hay que **pedírselo**.

## `Equatable`: comparar con `==`

```swift title="equatable.swift"
struct Producto: Equatable {
    let nombre: String
    let precio: Int
}

let a = Producto(nombre: "Café", precio: 45)
let b = Producto(nombre: "Café", precio: 45)
let c = Producto(nombre: "Té", precio: 30)

print(a == b)
print(a == c)
print([a, c].contains(b))
```

```salida
true
false
true
```

El `: Equatable` después del nombre dice que `Producto` **adopta** el protocolo `Equatable`, que significa "se puede comparar con `==`". Un **protocolo** es una lista de capacidades que un tipo promete tener; los verás a fondo en unas lecciones. Lo importante ahora: como todas las propiedades de `Producto` ya saben compararse, **Swift escribe la comparación por ti**. Dos productos son iguales si todas sus propiedades lo son.

Fíjate en que `contains(_:)` también empezó a funcionar: solo existe para arrays de tipos `Equatable`.

## `Hashable`: en un `Set` o como clave

Para guardar tus tipos en un `Set` o usarlos como **clave** de un diccionario, Swift necesita poder calcular rápidamente una especie de "huella" de cada valor (un *hash*). Eso se pide con `Hashable`, que incluye a `Equatable`:

```swift title="hashable.swift"
struct Producto: Hashable {
    let nombre: String
    let precio: Int
}

let cafe = Producto(nombre: "Café", precio: 45)
let te = Producto(nombre: "Té", precio: 30)

let pedido = [cafe, te, cafe, cafe]
let distintos = Set(pedido)
print(distintos.count)

var cantidades: [Producto: Int] = [:]
for producto in pedido {
    cantidades[producto, default: 0] += 1
}
print(cantidades[cafe] ?? 0)
```

```salida
2
3
```

Igual que con `Equatable`, Swift lo escribe todo por ti si todas las propiedades son `Hashable` (como `String`, `Int`, `Bool`…). En la práctica, a casi todos tus structs de datos les conviene ser `Hashable`: cuesta una palabra.

## `CustomStringConvertible`: cómo se imprime

`print` muestra un struct con todos sus campos: `Producto(nombre: "Café", precio: 45)`. Está bien para depurar, pero puedes elegir otra forma adoptando `CustomStringConvertible` y escribiendo una propiedad calculada `description`:

```swift title="descripcion.swift"
struct Producto: Hashable, CustomStringConvertible {
    let nombre: String
    let precio: Int

    var description: String {
        "\(nombre) ($\(precio))"
    }
}

let cafe = Producto(nombre: "Café", precio: 45)
print(cafe)
print("En oferta: \(cafe)")
```

```salida
Café ($45)
En oferta: Café ($45)
```

Esta vez sí tienes que escribir algo: `description`. Es lo que el protocolo exige a quien lo adopta. A cambio, `print` y la interpolación `\(…)` usarán tu texto. Fíjate en que un tipo puede adoptar **varios protocolos**, separados por comas.

## Copiar con un cambio

Una tarea frecuente: tener un valor y querer otro igual salvo en un dato. Con structs es natural, porque asignar ya copia:

```swift title="copiar.swift"
struct Producto: Hashable {
    let nombre: String
    var precio: Int
}

let cafe = Producto(nombre: "Café", precio: 45)
var cafeCaro = cafe
cafeCaro.precio = 52

print(cafe.precio)
print(cafeCaro.precio)
print(cafe == cafeCaro)
```

```salida
45
52
false
```

`cafe` no cambia: `cafeCaro` es una copia independiente, como viste en la lección anterior.

> [!resumen] En resumen
>
> Adopta un protocolo escribiendo `: Protocolo` tras el nombre del tipo. `Equatable` permite comparar con `==` (y usar `contains`); `Hashable` permite guardar en un `Set` y usar como clave de diccionario. Si todas las propiedades ya los cumplen, Swift escribe el código por ti. `CustomStringConvertible` te pide una propiedad `description` y cambia cómo se imprime el tipo. Con structs, copiar y cambiar un dato es asignar y modificar la copia.

> [!ejercicio] Practica
>
> 1. Haz que `Tarea` sea `Hashable` y usa un `Set<Tarea>` para eliminar tareas repetidas de un array.
> 2. Añade a `Tarea` una `description` que la muestre como "✅ Comprar leche" o "⬜ Comprar leche".
> 3. Crea un `struct Coordenada: Hashable` con `x` e `y`, y un diccionario `[Coordenada: String]` que guarde qué hay en algunas casillas de un tablero.
> 4. Quita `Hashable` a `Producto` en el ejemplo del diccionario y lee el error que da Swift.

> [!nota] Esta lección en Kotlin
>
> [data class](/cursos/kotlin/objetos/comparar-e-imprimir.html): en Kotlin, una sola palabra te da `==`, `hashCode`, `toString` y `copy`.
