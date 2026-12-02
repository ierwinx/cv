---
titulo: "Genéricos"
resumen: "Escribir funciones y tipos que funcionan con cualquier tipo usando `<T>`, exigir capacidades con restricciones como `<T: Comparable>`, crear una pila genérica y la diferencia entre `some` y `any`."
minutos: 13
orden: 13
---

Llevas todo el curso usando genéricos sin saberlo. Un array de enteros es un `[Int]`; uno de textos, un `[String]`; uno de tareas, un `[Tarea]`. No hay tres tipos de array escritos por separado: hay **un** `Array` que funciona con **cualquier** tipo de elemento. Su nombre completo lo delata: `Array<Int>`, `Array<String>`. Lo mismo `Optional<Int>`, `Dictionary<String, Int>` o `Set<Producto>`. En esta lección vas a escribir tus propias funciones y tipos genéricos.

## El problema

Imagina que quieres una función que cree un array repitiendo un valor:

```swift
func repetirEntero(_ valor: Int, veces: Int) -> [Int] { … }
func repetirTexto(_ valor: String, veces: Int) -> [String] { … }
```

El código de las dos sería **idéntico**; solo cambia el tipo. Y mañana querrías una para `Double`, otra para `Tarea`…

## Funciones genéricas

```swift title="generica.swift"
func repetir<T>(_ valor: T, veces: Int) -> [T] {
    var resultado: [T] = []
    for _ in 0..<veces {
        resultado.append(valor)
    }
    return resultado
}

print(repetir(7, veces: 3))
print(repetir("hola", veces: 2))
print(repetir(true, veces: 4))
```

```salida
[7, 7, 7]
["hola", "hola"]
[true, true, true, true]
```

- `<T>` tras el nombre declara un **parámetro de tipo**: un hueco que se llenará con un tipo concreto en cada llamada. `T` es el nombre convencional (de *type*), pero puede ser cualquiera: `<Elemento>`, `<Valor>`.
- Dentro, `T` se usa como cualquier tipo: el parámetro es un `T` y el resultado, un `[T]`.
- Al llamarla, Swift **deduce** qué es `T` por el argumento: con `7`, `T` es `Int` y devuelve `[Int]`; con `"hola"`, `String`.

Lo importante: sigue habiendo comprobación de tipos. `repetir(7, veces: 3)` devuelve un `[Int]` de verdad, no un "array de cualquier cosa".

## Restricciones: exigir capacidades

Ahora una función que devuelva el mayor de dos valores:

```swift title="sin-restriccion.swift" falla
func mayor<T>(_ a: T, _ b: T) -> T {
    a > b ? a : b
}
```

```salida
sin-restriccion.swift:2:7: error: referencing operator function '>' on 'Comparable' requires that 'T' conform to 'Comparable'
```

Swift tiene razón: `T` puede ser **cualquier** tipo, y no todos se pueden comparar con `>` (¿qué tarea es "mayor" que otra?). Hay que **restringir** `T` a los tipos que tienen esa capacidad, con un protocolo:

```swift title="restriccion.swift"
func mayor<T: Comparable>(_ a: T, _ b: T) -> T {
    a > b ? a : b
}

print(mayor(3, 9))
print(mayor("pera", "manzana"))
print(mayor(2.5, 1.5))
```

```salida
9
pera
2.5
```

`<T: Comparable>` se lee "`T` puede ser cualquier tipo, **siempre que** sea `Comparable`". Así se juntan las dos ideas: los protocolos dicen qué capacidad hace falta, y los genéricos permiten aprovecharla con cualquier tipo que la tenga.

## Tipos genéricos

Los tipos también pueden ser genéricos. Un ejemplo clásico es la **pila**: una colección donde solo se añade y se quita por arriba, como una pila de platos. Es lo que usa cualquier botón "Deshacer": el último cambio que hiciste es el primero que se deshace.

```swift title="pila.swift"
struct Pila<Elemento> {
    private var elementos: [Elemento] = []

    var cima: Elemento? {
        elementos.last
    }

    var estaVacia: Bool {
        elementos.isEmpty
    }

    mutating func apilar(_ elemento: Elemento) {
        elementos.append(elemento)
    }

    mutating func desapilar() -> Elemento? {
        elementos.popLast()
    }
}

var cambios = Pila<String>()
cambios.apilar("Escribir título")
cambios.apilar("Poner en negrita")
cambios.apilar("Borrar párrafo")

print(cambios.desapilar() ?? "nada")
print(cambios.cima ?? "nada")

var numeros = Pila<Int>()
numeros.apilar(42)
print(numeros.estaVacia)
```

```salida
Borrar párrafo
Poner en negrita
false
```

- `struct Pila<Elemento>` declara un tipo con un parámetro de tipo, `Elemento`.
- Al crear una pila dices de qué: `Pila<String>()`, `Pila<Int>()`. Cada una solo admite su tipo: `cambios.apilar(42)` no compilaría.
- `popLast()` quita y devuelve el último elemento del array, o `nil` si está vacío.
- Fíjate en que todo lo que has aprendido en el módulo sigue valiendo: propiedades privadas, calculadas, métodos `mutating`.

## `some` y `any`

En la lección de protocolos usaste `any Figura` para decir "cualquier figura, y puede cambiar". Su pareja es **`some`**, que verás muchísimo en SwiftUI (`some View`):

```swift
func figuraDeMuestra() -> some Figura {
    Cuadrado(lado: 2)
}
```

`some Figura` significa "**un** tipo concreto que cumple `Figura`; no te digo cuál, pero siempre es el mismo". Swift sí sabe cuál es, y lo aprovecha para generar código más rápido. Es como un genérico visto desde fuera.

| Escribes | Significa |
| --- | --- |
| `any Figura` | Cualquier figura; puede ser un tipo distinto cada vez (como en `[any Figura]`). |
| `some Figura` | Una figura de un tipo concreto y fijo, que no hace falta nombrar. |

Regla práctica: usa `some` cuando puedas y `any` cuando necesites mezclar tipos distintos.

> [!resumen] En resumen
>
> Un genérico es código que funciona con cualquier tipo. `func f<T>(…)` declara un parámetro de tipo `T` que Swift deduce en cada llamada; `struct Tipo<Elemento>` crea un tipo genérico que se usa como `Tipo<Int>`. `<T: Protocolo>` restringe `T` a los tipos con esa capacidad. `Array`, `Optional`, `Dictionary` y `Set` son genéricos. `some Protocolo` es un tipo concreto sin nombrar; `any Protocolo`, cualquier tipo que lo cumpla.

> [!ejercicio] Practica
>
> 1. Escribe `func primeroYUltimo<T>(_ lista: [T]) -> (T, T)?` que devuelva `nil` si la lista está vacía.
> 2. Escribe `func contar<T: Equatable>(_ valor: T, en lista: [T]) -> Int`.
> 3. Añade a `Pila` una propiedad `cantidad` y un método `vaciar()`.
> 4. Crea un `struct Caja<Contenido>` con una propiedad `contenido` y un método `func transformar<Nuevo>(_ f: (Contenido) -> Nuevo) -> Caja<Nuevo>`. Pruébalo convirtiendo una `Caja<Int>` en una `Caja<String>`.

> [!nota] Esta lección en Kotlin
>
> [Genéricos](/cursos/kotlin/objetos/genericos.html): `<T>`, restricciones con `:` y una pila genérica en Kotlin.
